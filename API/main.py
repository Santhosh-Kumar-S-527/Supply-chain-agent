from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import sys
import io
import os
import uuid
import traceback

# Avoid re-wrapping stdout/stderr here; keep logs controlled by Python logging.


# Add parent directory to sys.path so agents can be imported
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


from agents.inventory_management.agent import inventory_graph
from agents.supplier_sourcing.agent import CompleteSuppliersManagerAgent
from agents.compliance_fulfillment.agent import ComplianceAndFulfillmentAgent

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    # Use permissive CORS during local dev (frontend runs on :5173 via Vite).
    allow_origins=["*"],

    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SenderDetails(BaseModel):
    company: str
    address: str
    name: str
    title: str
    phone: str
    email: str

class OutboundAllRequest(BaseModel):
    categorized_needs: Dict[str, List[Dict[str, Any]]]
    sender_details: SenderDetails

class CheckQuotesRequest(BaseModel):
    category: str
    contacted_suppliers: List[Dict[str, Any]]

class EvaluateRequest(BaseModel):
    category: str
    quotes: List[Dict[str, Any]]
    user_policy: Dict[str, Any]

@app.get("/inventory")
def inventory():
    # Return mock inventory list exactly as before
    return [
        # # Electronics
        # {"product_id":"P001","product_name":"Wireless Mouse","category":"Electronics","current_stock":120,"today_sales":50,"remaining_stock":70},
        # {"product_id":"P002","product_name":"Mechanical Keyboard","category":"Electronics","current_stock":40,"today_sales":20,"remaining_stock":20},
        # {"product_id":"P003","product_name":"Bluetooth Speaker","category":"Electronics","current_stock":60,"today_sales":18,"remaining_stock":42},

        # # Grocery
        # {"product_id":"P004","product_name":"Basmati Rice 5kg","category":"Grocery","current_stock":200,"today_sales":35,"remaining_stock":165},
        # {"product_id":"P005","product_name":"Sunflower Oil 1L","category":"Grocery","current_stock":150,"today_sales":45,"remaining_stock":105},
        # {"product_id":"P006","product_name":"Wheat Flour 10kg","category":"Grocery","current_stock":100,"today_sales":25,"remaining_stock":75},

        # # Fashion
        # {"product_id":"P007","product_name":"Men's T-Shirt","category":"Fashion","current_stock":80,"today_sales":30,"remaining_stock":50},
        # {"product_id":"P008","product_name":"Women's Jeans","category":"Fashion","current_stock":60,"today_sales":15,"remaining_stock":45},
        # {"product_id":"P009","product_name":"Running Shoes","category":"Fashion","current_stock":50,"today_sales":12,"remaining_stock":38},

        # # Home & Kitchen
        # {"product_id":"P010","product_name":"Pressure Cooker","category":"Home & Kitchen","current_stock":40,"today_sales":8,"remaining_stock":32},
        # {"product_id":"P011","product_name":"Mixer Grinder","category":"Home & Kitchen","current_stock":35,"today_sales":10,"remaining_stock":25},
        # {"product_id":"P012","product_name":"Non-Stick Pan","category":"Home & Kitchen","current_stock":55,"today_sales":14,"remaining_stock":41},

        # # Sports
        # {"product_id":"P013","product_name":"Football","category":"Sports","current_stock":70,"today_sales":22,"remaining_stock":48},
        # {"product_id":"P014","product_name":"Cricket Bat","category":"Sports","current_stock":45,"today_sales":9,"remaining_stock":36},
        # {"product_id":"P015","product_name":"Yoga Mat","category":"Sports","current_stock":65,"today_sales":18,"remaining_stock":47},

        # # Beauty
        # {"product_id":"P016","product_name":"Face Wash","category":"Beauty","current_stock":90,"today_sales":28,"remaining_stock":62},
        # {"product_id":"P017","product_name":"Shampoo","category":"Beauty","current_stock":120,"today_sales":40,"remaining_stock":80},
        # {"product_id":"P018","product_name":"Body Lotion","category":"Beauty","current_stock":85,"today_sales":21,"remaining_stock":64},

        # # Books
        # {"product_id":"P019","product_name":"Python Programming","category":"Books","current_stock":30,"today_sales":6,"remaining_stock":24},
        # {"product_id":"P020","product_name":"Data Science Handbook","category":"Books","current_stock":25,"today_sales":5,"remaining_stock":20},
        # {"product_id":"P021","product_name":"AI Fundamentals","category":"Books","current_stock":20,"today_sales":4,"remaining_stock":16},

        # # Toys
        # {"product_id":"P022","product_name":"Building Blocks Set","category":"Toys","current_stock":60,"today_sales":16,"remaining_stock":44},
        # {"product_id":"P023","product_name":"Remote Control Car","category":"Toys","current_stock":35,"today_sales":11,"remaining_stock":24},
        # {"product_id":"P024","product_name":"Doll House","category":"Toys","current_stock":28,"today_sales":7,"remaining_stock":21},

        # # Automotive
        # {"product_id":"P025","product_name":"Car Phone Holder","category":"Automotive","current_stock":75,"today_sales":19,"remaining_stock":56},
        # {"product_id":"P026","product_name":"Engine Oil","category":"Automotive","current_stock":90,"today_sales":23,"remaining_stock":67},
        # {"product_id":"P027","product_name":"Bike Helmet","category":"Automotive","current_stock":50,"today_sales":13,"remaining_stock":37},

        # # Office Supplies
        # {"product_id":"P028","product_name":"A4 Paper Pack","category":"Office Supplies","current_stock":140,"today_sales":32,"remaining_stock":108},
        # {"product_id":"P029","product_name":"Stapler","category":"Office Supplies","current_stock":45,"today_sales":8,"remaining_stock":37},
        # {"product_id":"P030","product_name":"Whiteboard Marker Set","category":"Office Supplies","current_stock":65,"today_sales":15,"remaining_stock":50}
        { "product_id": "P001", "product_name": "Wireless Mouse", "category":"Electronics", "current_stock": 120, "today_sales": 50, "remaining_stock": 70 }, 
        { "product_id": "P002", "product_name": "Mechanical Keyboard", "category":"Electronics", "current_stock": 40, "today_sales": 20, "remaining_stock": 20 }
    ]

import traceback

@app.post("/api/pipeline/analyze")
def analyze_inventory():
    try:
        final_state = inventory_graph.invoke({
            "current_inventory": [], 
            "historical_sales": [], 
            "final_output": None
        })
        output = final_state.get("final_output")
        agent1_payload = output.model_dump() if hasattr(output, "model_dump") else output

        if not agent1_payload or "replenishments" not in agent1_payload or not agent1_payload["replenishments"]:
            return {"status": "no_replenishment", "categorized_needs": {}}

        agent1_payload["products"] = agent1_payload.pop("replenishments")
        
        agent2 = CompleteSuppliersManagerAgent()
        categorized_needs = agent2.segment_items(agent1_payload)
        
        return {"status": "success", "categorized_needs": categorized_needs}
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/pipeline/outbound_all")
def outbound_all(req: OutboundAllRequest):
    try:
        agent2 = CompleteSuppliersManagerAgent()
        results = {}
        for category, items in req.categorized_needs.items():
            contacted = agent2.process_outbound_for_category(category, items, req.sender_details.model_dump())
            results[category] = contacted
        return {"status": "success", "contacted_suppliers_map": results}
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/pipeline/check_quotes")
def check_quotes(req: CheckQuotesRequest):
    try:
        agent2 = CompleteSuppliersManagerAgent()
        quotes = agent2.fetch_inbound_quotes_for_category(req.category, req.contacted_suppliers, interactive=False)
        return {"status": "success", "quotes": quotes}
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/pipeline/evaluate")
def evaluate_quotes(req: EvaluateRequest):
    # Always return a JSON payload (even on failure) so the frontend never sees a raw 500.
    trace_id = str(uuid.uuid4())
    try:
        agent2 = CompleteSuppliersManagerAgent()
        agent3 = ComplianceAndFulfillmentAgent(user_policy=req.user_policy)

        if not req.quotes:
            return {"status": "error", "message": "No quotes provided to evaluate."}

        report_block = agent2.rank_quotes_for_category(req.category, req.quotes)
        negotiation_results = agent3.process_negotiation_pipeline(
            req.category,
            report_block,
            req.quotes,
            interactive=False,
        )

        return {
            "status": "success",
            "report": report_block,
            "negotiation_results": negotiation_results,
        }
    except Exception:
        tb = traceback.format_exc()
        traceback.print_exc()
        print(f"[evaluate] trace_id={trace_id}\n{tb}")
        return {
            "status": "error",
            "message": "Evaluation failed on the server.",
            "traceId": trace_id,
        }
