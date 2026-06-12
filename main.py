import sys
import io
import json
from typing import List, Dict, Any, Optional
from pydantic import BaseModel
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
import uvicorn

# Prevent terminal encoding crashes
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

# Import multi-agent systems
from agents.supplier_sourcing.agent import CompleteSuppliersManagerAgent, UI
from agents.compliance_fulfillment.agent import ComplianceAndFulfillmentAgent

app = FastAPI(title="Multi-Agent Supply Chain API")

# Configure CORS for React compatibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------
# PYDANTIC RECONCILIATION SCHEMAS
# ---------------------------------------------------------------------
class UserPolicyInput(BaseModel):
    max_advance_payment_percentage: float
    min_return_window_days: int
    acceptable_liability_parties: List[str]

class EvaluateRequest(BaseModel):
    category: str
    quotes: List[Dict[str, Any]]
    user_policy: UserPolicyInput

# ---------------------------------------------------------------------
# BACKGROUND EMAIL POLLING ROUTE (Stops the terminal flooding loop)
# ---------------------------------------------------------------------
@app.post("/api/pipeline/check_quotes")
async def check_quotes_background_endpoint(payload: Dict[str, Any]):
    """
    Handles background quote updates from App.jsx safely without 
    flooding the console logs with repeated print metrics.
    """
    try:
        category = payload.get("category", "unknown")
        agent2 = CompleteSuppliersManagerAgent()
        
        # Call fetch with interactive=False to bypass blocking terminal input loops
        contacted = payload.get("contacted", [])
        quotes = agent2.fetch_inbound_quotes_for_category(category, contacted, interactive=False)
        
        return {"success": True, "quotes": jsonable_encoder(quotes)}
    except Exception as e:
        return {"success": False, "quotes": [], "error": str(e)}

# ---------------------------------------------------------------------
# MAIN EVALUATION PIPELINE ROUTE (Fixes the 500 Crash Error)
# ---------------------------------------------------------------------
@app.post("/api/pipeline/evaluate")
async def evaluate_category_pipeline(payload: EvaluateRequest):
    try:
        print(f"\n[API] Executing Compliance Assessment for: {payload.category.upper()}")
        
        agent2 = CompleteSuppliersManagerAgent()
        
        policy_dict = {
            "max_advance_payment_percentage": payload.user_policy.max_advance_payment_percentage,
            "min_return_window_days": payload.user_policy.min_return_window_days,
            "acceptable_liability_parties": [p.lower().strip() for p in payload.user_policy.acceptable_liability_parties]
        }
        
        # 1. Run Ranking Logic safely
        report_block = agent2.rank_quotes_for_category(payload.category, payload.quotes)
        ranked_suppliers = report_block.get("ranked_supplier_list", [])
        
        if not ranked_suppliers:
            return {
                "success": False,
                "report": report_block,
                "negotiation_results": {"report_block": "No qualified candidate quotes available for assessment."}
            }
            
        # 2. Extract Top Candidate metrics
        top_supplier = ranked_suppliers[0]
        s_id = top_supplier["supplier_id"]
        s_name = top_supplier["supplier_name"]
        
        # 3. Instantiate Compliance Engine
        agent3 = ComplianceAndFulfillmentAgent(user_policy=policy_dict)
        
        # Query target collection safely to check terms compliance
        policy_doc = agent3.policies_collection.find_one({"supplier_id": s_id})
        
        if policy_doc:
            analysis = agent3.analyze_conflicts(s_name, policy_doc)
            
            if analysis.get("has_conflict"):
                # Formulate counter-proposal variations via Groq
                changes_needed = f"Adjust return window to {policy_dict['min_return_window_days']} days, advance payment to {policy_dict['max_advance_payment_percentage'] * 100}%, and liability to {policy_dict['acceptable_liability_parties']}."
                neg_prompt = f"Draft a concise business email to {s_name} requesting the following term updates: '{changes_needed}'."
                counter_offer = agent3.call_groq(neg_prompt)
                
                failed_email = agent3.get_supplier_email(s_id)
                subject = f"Procurement Compliance Alignment Notice ({s_id})"
                
                # Dispatch negotiation notice safely without blocking connection states
                agent3.email_helper.send_email(failed_email, subject, counter_offer)
                
                return {
                    "success": True,
                    "status": "negotiating",
                    "report": jsonable_encoder(report_block),
                    "negotiation_results": {
                        "report_block": f"⚠️ Terms Discrepancy Found for {s_name}.\nReason: {analysis['conflict_reasoning']}\n\n[COUNTER OFFER DISPATCHED] Terms renegotiation proposal sent to {failed_email}."
                    }
                }
                
        # 4. If clean compliance verified, authorize automated contract deal sign-offs
        agent3.send_deal_acceptance(s_id, s_name)
        
        # Dispatch brief automated professional cancellation notes to runner-up options
        for runner_up in ranked_suppliers[1:]:
            agent3.send_rejection_notice(runner_up["supplier_id"], runner_up["supplier_name"])

        return {
            "success": True,
            "status": "completed",
            "report": jsonable_encoder(report_block),
            "negotiation_results": {
                "report_block": f"✅ Compliance verified for {s_name}.\nDeal acceptance confirmations and purchase agreements finalized.\nProfessional notices sent to runner-up candidates."
            }
        }

    except Exception as e:
        import traceback
        print("\n❌ --- CRASH LOG TRACEBACK --- ❌")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Pipeline Processing Error: {str(e)}")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)