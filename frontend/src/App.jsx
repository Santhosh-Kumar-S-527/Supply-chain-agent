import { useState, useEffect } from 'react';
import { Package, Play, Activity, CheckCircle, Settings, RefreshCw, Mail, Clock, ShieldCheck, ChevronRight, AlertTriangle, Sliders } from 'lucide-react';

const API_BASE = 'http://localhost:8000';

function App() {
  const [inventory, setInventory] = useState([]);
  const [loadingInventory, setLoadingInventory] = useState(true);
  
  // pipelineState: idle | analyzing | categories_ready | sending_emails | managing_quotes
  const [pipelineState, setPipelineState] = useState('idle'); 
  const [categorizedNeeds, setCategorizedNeeds] = useState({});
  const [contactedSuppliers, setContactedSuppliers] = useState({});
  const [receivedQuotes, setReceivedQuotes] = useState({});
  const [categoryStatus, setCategoryStatus] = useState({}); // 'waiting', 'reviewing', 'evaluating', 'completed'
  
  const [senderDetails, setSenderDetails] = useState({
    company: 'Nexus Supply Chain',
    address: '123 Tech Park',
    name: 'Admin User',
    title: 'Procurement Head',
    phone: '555-0199',
    email: 'admin@nexus.com'
  });
  
  const [userPolicy, setUserPolicy] = useState({
    max_advance_payment_percentage: 0.50,
    min_return_window_days: 30,
    acceptable_liability_parties: ['seller', 'shared']
  });

  const [results, setResults] = useState({});

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    setLoadingInventory(true);
    try {
      const res = await fetch(`${API_BASE}/inventory`);
      const data = await res.json();
      setInventory(data);
    } catch (e) {
      console.error(e);
    }
    setLoadingInventory(false);
  };

  const startPipeline = async () => {
    setPipelineState('analyzing');
    try {
      const res = await fetch(`${API_BASE}/api/pipeline/analyze`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'success' && Object.keys(data.categorized_needs).length > 0) {
        setCategorizedNeeds(data.categorized_needs);
        setPipelineState('categories_ready');
      } else {
        alert("No replenishments needed!");
        setPipelineState('idle');
      }
    } catch (e) {
      console.error(e);
      setPipelineState('idle');
    }
  };

  const sendInitialEmails = async () => {
    setPipelineState('sending_emails');
    try {
      const res = await fetch(`${API_BASE}/api/pipeline/outbound_all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categorized_needs: categorizedNeeds,
          sender_details: senderDetails
        })
      });
      const data = await res.json();
      
      if (data.status === 'success') {
        setContactedSuppliers(data.contacted_suppliers_map);
        
        const initialStatus = {};
        const initialQuotes = {};
        Object.keys(data.contacted_suppliers_map).forEach(cat => {
          initialStatus[cat] = 'waiting';
          initialQuotes[cat] = [];
        });
        setCategoryStatus(initialStatus);
        setReceivedQuotes(initialQuotes);
        setPipelineState('managing_quotes');
      }
    } catch (e) {
      console.error(e);
      setPipelineState('categories_ready');
    }
  };

  const manualRefreshQuotes = async (category) => {
    try {
      const res = await fetch(`${API_BASE}/api/pipeline/check_quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: category,
          contacted_suppliers: contactedSuppliers[category] || []
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setReceivedQuotes(prev => ({...prev, [category]: data.quotes}));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const waitThirtyMins = (category) => {
    alert(`System will now check quotes for ${category} periodically.`);
  };

  const showQuoteReview = (category) => {
    setCategoryStatus(prev => ({...prev, [category]: 'reviewing'}));
  };

  const cancelReview = (category) => {
    setCategoryStatus(prev => ({...prev, [category]: 'waiting'}));
  };

  const evaluateQuotes = async (category) => {
    setCategoryStatus(prev => ({...prev, [category]: 'evaluating'}));
    try {
      const res = await fetch(`${API_BASE}/api/pipeline/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: category,
          quotes: receivedQuotes[category] || [],
          user_policy: userPolicy
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        setResults(prev => ({...prev, [category]: data}));
        setCategoryStatus(prev => ({...prev, [category]: 'completed'}));
      } else {
        alert(data.message || 'Error evaluating quotes');
        setCategoryStatus(prev => ({...prev, [category]: 'waiting'}));
      }
    } catch (e) {
      console.error(e);
      setCategoryStatus(prev => ({...prev, [category]: 'waiting'}));
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans p-6 overflow-hidden relative">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600 rounded-full blur-[120px] opacity-20 pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600 rounded-full blur-[120px] opacity-20 pointer-events-none"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <header className="flex items-center justify-between mb-8 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
              <Activity size={28} />
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">Nexus Supply Chain</h1>
          </div>
          <button onClick={fetchInventory} className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-all duration-300 text-sm font-medium">
            <RefreshCw size={16} /> Sync Database
          </button>
        </header>

        {/* Top Section: Inventory & Orchestration Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Main Left/Center Column */}
          <div className="col-span-1 lg:col-span-2 space-y-6">
            {/* Inventory Overview */}
            <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-2xl h-full max-h-[850px]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold flex items-center gap-2"><Package size={20} className="text-indigo-400"/> Inventory Overview</h2>
                <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-semibold rounded-full">Live</span>
              </div>
              
              <div className="overflow-x-auto h-[calc(100%-4rem)] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left text-sm whitespace-nowrap relative">
                  <thead className="bg-slate-800/90 backdrop-blur-sm text-slate-400 border-b border-white/5 sticky top-0 z-10">
                    <tr>
                      <th className="py-3 px-4 rounded-tl-lg">Product ID</th>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Remaining Stock</th>
                      <th className="py-3 px-4 text-right rounded-tr-lg">Today's Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingInventory ? (
                      <tr><td colSpan="5" className="py-8 text-center text-slate-500 animate-pulse">Loading inventory...</td></tr>
                    ) : (
                      inventory.map((item, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 font-mono text-slate-400">{item.product_id}</td>
                          <td className="py-3 px-4 font-medium">{item.product_name}</td>
                          <td className="py-3 px-4 text-slate-400">{item.category}</td>
                          <td className={`py-3 px-4 text-right font-semibold ${item.remaining_stock < 30 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {item.remaining_stock}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400">{item.today_sales}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Column: Orchestration Panel */}
          <div className="col-span-1 space-y-6">
            <div className="bg-gradient-to-b from-indigo-900/40 to-slate-900/60 backdrop-blur-md border border-indigo-500/20 rounded-2xl p-6 shadow-2xl flex flex-col h-full max-h-[850px] overflow-y-auto custom-scrollbar">
              <h2 className="text-xl font-semibold mb-6 flex items-center gap-2"><Settings size={20} className="text-blue-400"/> Async Orchestration</h2>
              
              {/* Policy Settings - Always visible, allowing tweak during pipeline */}
              <div className="mb-6 bg-black/20 p-4 rounded-xl border border-white/5">
                <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2 mb-3"><Sliders size={14} className="text-indigo-400" /> Policy Settings</h3>
                <div className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Max Advance Payment (%)</label>
                    <input type="number" value={userPolicy.max_advance_payment_percentage * 100} onChange={e => setUserPolicy({...userPolicy, max_advance_payment_percentage: e.target.value / 100})} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Min Return Window (Days)</label>
                    <input type="number" value={userPolicy.min_return_window_days} onChange={e => setUserPolicy({...userPolicy, min_return_window_days: e.target.value})} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors" />
                  </div>
                </div>
              </div>

              {pipelineState === 'idle' && (
                <div className="space-y-4 mb-6">
                  <p className="text-sm text-slate-400">Step 1: Analyze inventory to discover restocking needs across all categories.</p>
                  <button 
                    onClick={startPipeline}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-xl font-semibold transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:shadow-[0_0_25px_rgba(37,99,235,0.5)]"
                  >
                    <Play size={18} /> Analyze Needs
                  </button>
                </div>
              )}

              {pipelineState === 'analyzing' && (
                <div className="flex flex-col items-center justify-center py-8 text-blue-400">
                  <RefreshCw className="animate-spin mb-3" size={32} />
                  <p className="font-medium animate-pulse">Agents analyzing stock history...</p>
                </div>
              )}

              {/* Items Needed to be Restocked Display */}
              {Object.keys(categorizedNeeds).length > 0 && (
                <div className="mb-6 bg-slate-800/50 border border-rose-500/30 rounded-xl overflow-hidden animate-fade-in-up">
                  <div className="bg-rose-500/10 px-4 py-3 border-b border-rose-500/20 flex items-center gap-2">
                    <AlertTriangle size={18} className="text-rose-400"/>
                    <h3 className="font-semibold text-rose-200 text-sm">Items Needed for Restock</h3>
                  </div>
                  <div className="max-h-60 overflow-y-auto custom-scrollbar p-2">
                    {Object.entries(categorizedNeeds).map(([cat, items]) => (
                      <div key={cat} className="mb-3 last:mb-0">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 px-2">{cat}</h4>
                        <div className="space-y-1">
                          {items.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center text-xs bg-white/5 hover:bg-white/10 px-3 py-2 rounded transition-colors">
                              <span className="font-medium">{item.product_name || item.name || 'Unknown Item'}</span>
                              <span className="text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                {item.required_quantity || item.quantity || item.recommended_quantity || 0} needed
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pipelineState === 'categories_ready' && (
                <div className="animate-fade-in-up">
                  <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl mb-4">
                    <h3 className="font-semibold text-indigo-300 mb-1">Ready for Sourcing</h3>
                    <p className="text-sm text-slate-300 mb-4">Confirm details to send outbound RFQs to suppliers for the above items.</p>
                    
                    <div className="space-y-3 mb-4">
                      <h4 className="text-xs font-semibold text-slate-400 uppercase">Confirm Sender Details</h4>
                      <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-1.5 text-sm" value={senderDetails.name} onChange={e => setSenderDetails({...senderDetails, name: e.target.value})} placeholder="Your Name" />
                      <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-1.5 text-sm" value={senderDetails.company} onChange={e => setSenderDetails({...senderDetails, company: e.target.value})} placeholder="Company Name" />
                      <input className="w-full bg-black/40 border border-white/10 rounded px-3 py-1.5 text-sm" value={senderDetails.email} onChange={e => setSenderDetails({...senderDetails, email: e.target.value})} placeholder="Email" />
                    </div>

                    <button 
                      onClick={sendInitialEmails}
                      className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-lg font-semibold transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)]"
                    >
                      <Mail size={18} /> Send Initial Emails (All)
                    </button>
                  </div>
                </div>
              )}

              {pipelineState === 'sending_emails' && (
                <div className="flex flex-col items-center justify-center py-8 text-indigo-400">
                  <Mail className="animate-bounce mb-3" size={32} />
                  <p className="font-medium">Dispatching emails to suppliers...</p>
                </div>
              )}

              {/* Finalized Results in the right column */}
              {pipelineState === 'managing_quotes' && Object.keys(results).length > 0 && (
                <div className="animate-fade-in-up flex-1 mt-4">
                  <div className="mb-4 pb-2 border-b border-white/10 flex items-center justify-between">
                    <h3 className="font-semibold text-emerald-400 flex items-center gap-2"><ShieldCheck size={18}/> Finalized Negotiations</h3>
                    <span className="bg-emerald-500/20 text-emerald-300 text-xs px-2 py-0.5 rounded-full">{Object.keys(results).length} completed</span>
                  </div>
                  
                  <div className="space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
                    {Object.entries(results).map(([cat, res]) => (
                      <div key={cat} className="p-3 bg-emerald-900/10 border border-emerald-500/20 rounded-xl hover:bg-emerald-900/20 transition-colors">
                        <h4 className="font-semibold text-sm mb-2 capitalize text-emerald-300">{cat}</h4>
                        {res.negotiation_results && res.negotiation_results.report_block && (
                           <div className="p-2 bg-black/30 rounded text-xs text-emerald-100/80 whitespace-pre-wrap font-mono">
                             {res.negotiation_results.report_block}
                           </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Section: Manage Quote Returns (Spans full width) */}
        {pipelineState === 'managing_quotes' && (
          <div className="bg-slate-900/60 backdrop-blur-md border border-indigo-500/30 rounded-2xl p-6 shadow-[0_0_30px_rgba(79,70,229,0.15)] animate-fade-in-up">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2 text-indigo-300">
              <Mail size={20} className="text-indigo-400"/> Manage Quote Returns
            </h2>
            
            {/* Grid spanning full width: 1 col on mobile, 2 on md, 3 on lg, 4 on xl */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Object.keys(categorizedNeeds).map((cat) => {
                if (categoryStatus[cat] === 'completed') return null;
                
                const contacted = contactedSuppliers[cat]?.length || 0;
                const quotesData = receivedQuotes[cat] || [];
                const quotesCount = quotesData.length;
                
                const isWaiting = categoryStatus[cat] === 'waiting';
                const isReviewing = categoryStatus[cat] === 'reviewing';
                const isEvaluating = categoryStatus[cat] === 'evaluating';
                
                return (
                  <div key={cat} className="p-5 bg-slate-800/80 border border-slate-700 rounded-xl hover:border-slate-600 transition-colors shadow-lg flex flex-col h-full">
                    <div className="flex justify-between items-center mb-4 pb-3 border-b border-white/5">
                      <h4 className="font-bold text-lg capitalize text-blue-200 truncate pr-2">{cat}</h4>
                      <span className="text-xs font-mono bg-blue-500/20 text-blue-300 px-3 py-1.5 rounded-full font-semibold border border-blue-500/30 whitespace-nowrap">
                        Quotes: {quotesCount} / {contacted}
                      </span>
                    </div>
                    
                    {isEvaluating && (
                      <div className="flex flex-col items-center justify-center gap-3 text-sm text-amber-400 py-8 bg-black/20 rounded-lg border border-amber-500/20 flex-1">
                        <RefreshCw className="animate-spin" size={24} />
                        <span className="font-medium tracking-wide">Negotiating Compliance...</span>
                      </div>
                    )}

                    {isReviewing && (
                      <div className="space-y-3 animate-fade-in-up flex-1 flex flex-col">
                        <h5 className="text-sm font-semibold text-blue-300">Received Quotes Summary:</h5>
                        <div className="max-h-40 overflow-y-auto space-y-2 pr-2 custom-scrollbar flex-1">
                          {quotesData.map((q, idx) => (
                            <div key={idx} className="bg-black/40 p-3 rounded-lg border border-white/5 text-sm">
                              <span className="font-semibold text-white block mb-1">{q.supplier_name}</span>
                              <span className="text-emerald-400 font-mono">${q.quoted_amount}</span> <span className="text-slate-400 text-xs">for {q.quoted_items?.length || 0} items</span>
                            </div>
                          ))}
                        </div>
                        <div className="bg-amber-500/10 p-3 rounded-lg border border-amber-500/20 mt-auto">
                          <p className="text-sm font-medium text-amber-200 mb-3 text-center">Are these quotes fine? Send to Agent 3?</p>
                          <div className="flex gap-2">
                            <button onClick={() => evaluateQuotes(cat)} className="flex-1 bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 border border-amber-500/40 rounded-lg py-2 text-sm font-semibold transition-all">
                              Yes, Evaluate
                            </button>
                            <button onClick={() => cancelReview(cat)} className="flex-1 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-lg py-2 text-sm transition-colors">
                              No, Wait
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {isWaiting && (
                      <div className="space-y-3 flex flex-col flex-1">
                        <button onClick={() => manualRefreshQuotes(cat)} className="w-full flex items-center gap-3 px-4 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-sm transition-colors border border-white/5 hover:border-white/20">
                          <div className="p-1.5 bg-blue-500/20 rounded-md"><RefreshCw size={16} className="text-blue-400" /></div>
                          <span className="font-medium">Manual Refresh</span>
                        </button>
                        
                        <button onClick={() => waitThirtyMins(cat)} className="w-full flex items-center gap-3 px-4 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-sm transition-colors border border-white/5 hover:border-white/20">
                          <div className="p-1.5 bg-indigo-500/20 rounded-md"><Clock size={16} className="text-indigo-400" /></div>
                          <span className="font-medium">Wait 30 minutes</span>
                        </button>
                        
                        <button 
                          onClick={() => showQuoteReview(cat)} 
                          disabled={quotesCount === 0}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-sm font-semibold transition-colors mt-auto"
                        >
                          Stop waiting & Evaluate <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
              
              {/* Empty state if all categories evaluated */}
              {Object.keys(categorizedNeeds).every(cat => categoryStatus[cat] === 'completed') && (
                <div className="col-span-full py-12 text-center text-slate-400">
                  All categories have been evaluated and finalized.
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default App;
