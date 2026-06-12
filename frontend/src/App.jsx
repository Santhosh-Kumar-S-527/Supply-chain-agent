import { useState, useEffect } from 'react';
import { 
  Package, Play, Activity, Settings, RefreshCw, Mail, 
  Clock, ShieldCheck, ChevronRight, AlertTriangle, Sliders, 
  CheckCircle2, User, Building
} from 'lucide-react';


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

  useEffect(() => {
    fetchInventory();

  }, []);





  // Background polling for quotes
  useEffect(() => {
    if (pipelineState !== 'managing_quotes') return;


    const interval = setInterval(() => {
      Object.keys(categoryStatus).forEach(cat => {
        if (categoryStatus[cat] === 'waiting') {
          manualRefreshQuotes(cat);
        }
      });
    }, 6000);

    return () => clearInterval(interval);
  }, [pipelineState, categoryStatus, contactedSuppliers]);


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
        const initialAutoPoll = {};
        Object.keys(data.contacted_suppliers_map).forEach(cat => {
          initialStatus[cat] = 'waiting';
          initialQuotes[cat] = [];
          initialAutoPoll[cat] = true;
        });
        setCategoryStatus(initialStatus);
        setReceivedQuotes(initialQuotes);
        // autoPollActive state removed from this simplified frontend

        setPipelineState('managing_quotes');
      }
    } catch (e) {
      console.error(e);
      setPipelineState('categories_ready');
    }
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
        const msg = data?.message || 'Error evaluating quotes';

        // UI improvement: use a non-blocking inline notification instead of window.alert
        setCategoryStatus(prev => ({...prev, [category]: 'waiting'}));
        // Minimal inline fallback (no extra dependencies): setResults with a local error payload
        setResults(prev => ({...prev, [category]: { status: 'error', message: msg, traceId: data?.traceId || null }}));
      }

    } catch (e) {
      console.error(e);
      setCategoryStatus(prev => ({...prev, [category]: 'waiting'}));
    }
  };

  const getStepNumber = () => {
    switch (pipelineState) {
      case 'idle': return 1;
      case 'analyzing': return 1;
      case 'categories_ready': return 2;
      case 'sending_emails': return 2;
      case 'managing_quotes': return 3;
      default: return 1;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-6 overflow-x-hidden relative">
      {/* Decorative ambient background glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto relative z-10 space-y-6">
        
        {/* Header Section */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-tr from-blue-600 to-indigo-600 text-white rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.3)] animate-pulse">
              <Activity size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold bg-gradient-to-r from-blue-400 via-indigo-300 to-white bg-clip-text text-transparent">
                Nexus AI Supply Chain
              </h1>
              <p className="text-xs text-slate-400">Autonomous Multi-Agent Procurement & Compliance System</p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button 
              onClick={fetchInventory} 
              className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 rounded-xl transition-all duration-300 text-sm font-medium w-full sm:w-auto"
            >
              <RefreshCw size={14} className={loadingInventory ? "animate-spin text-blue-400" : "text-slate-400"} /> 
              Sync Inventory DB
            </button>
          </div>
        </header>

        {/* Pipeline Progress Indicator */}
        <div className="bg-slate-900/40 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 shadow-lg">
          <h3 className="text-xs font-semibold uppercase text-slate-400 tracking-wider mb-4">Pipeline Flow Progression</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { step: 1, label: 'Demand Analysis', desc: 'Audit Stock Levels & Identify Restocks', icon: Package, activeState: pipelineState === 'idle' || pipelineState === 'analyzing' },
              { step: 2, label: 'Outbound RFQ', desc: 'Draft & Dispatch Sourcing Requests', icon: Mail, activeState: pipelineState === 'categories_ready' || pipelineState === 'sending_emails' },
              { step: 3, label: 'Inbound Sourcing', desc: 'Collect Proposals & Run AI Matchmaking', icon: Clock, activeState: pipelineState === 'managing_quotes' && Object.values(categoryStatus).some(s => s !== 'completed') },
              { step: 4, label: 'Compliance & Finalization', desc: 'Review policies, counter-offer & finalize', icon: ShieldCheck, activeState: Object.keys(results).length > 0 }
            ].map((node, i) => {
              const IconComponent = node.icon;
              const isCurrent = getStepNumber() === node.step || (node.step === 4 && Object.keys(results).length > 0);
              const isPast = getStepNumber() > node.step;
              
              return (
                <div key={i} className={`relative p-4 rounded-xl border transition-all duration-300 ${
                  isCurrent 
                    ? 'bg-gradient-to-b from-indigo-950/40 to-slate-900/60 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : isPast 
                      ? 'bg-slate-900/20 border-emerald-500/20 opacity-80'
                      : 'bg-slate-950/20 border-slate-900 opacity-50'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${
                      isCurrent 
                        ? 'bg-indigo-600 text-white' 
                        : isPast 
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-800 text-slate-400'
                    }`}>
                      <IconComponent size={16} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 block">STEP 0{node.step}</span>
                      <h4 className={`text-sm font-semibold ${isCurrent ? 'text-indigo-300' : isPast ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {node.label}
                      </h4>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2">{node.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Inventory Overview */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900/40 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-xl flex flex-col max-h-[600px]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Package size={20} className="text-blue-400"/>
                  <h2 className="text-lg font-bold">Warehouse Stock Matrix</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span className="text-xs text-slate-400 font-medium">Realtime Sync</span>
                </div>
              </div>
              
              <div className="overflow-auto border border-slate-800 rounded-xl custom-scrollbar flex-1 bg-black/20">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-900/80 text-slate-300 border-b border-slate-800 sticky top-0 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">SKU Code</th>
                      <th className="py-3.5 px-4">Item Description</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4 text-right">Remaining Stock</th>
                      <th className="py-3.5 px-4 text-right">Daily Velocity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {loadingInventory ? (
                      <tr>
                        <td colSpan="5" className="py-12 text-center text-slate-500 animate-pulse">
                          Querying warehouse registers...
                        </td>
                      </tr>
                    ) : (
                      inventory.map((item, i) => (
                        <tr key={i} className="hover:bg-slate-900/40 transition-colors">
                          <td className="py-3 px-4 font-mono text-slate-400">{item.product_id}</td>
                          <td className="py-3 px-4 font-medium text-slate-200">{item.product_name}</td>
                          <td className="py-3 px-4 text-slate-400 text-[11px]">{item.category}</td>
                          <td className="py-3 px-4 text-right font-mono">
                            <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                              item.remaining_stock < 35 
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
                            }`}>
                              {item.remaining_stock} units
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400 font-mono">{item.today_sales} units</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Orchestration Dashboard */}
          <div className="space-y-6">
            <div className="bg-slate-900/40 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 shadow-xl flex flex-col h-full">
              <div className="flex items-center gap-2 mb-4">
                <Settings size={20} className="text-indigo-400"/>
                <h2 className="text-lg font-bold">Orchestration Center</h2>
              </div>
              
              {/* Sliders / Policies Settings */}
              <div className="bg-black/30 p-4 rounded-xl border border-slate-800/60 mb-5 space-y-4">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders size={12} className="text-blue-400" /> Procurement Bounds
                </h3>
                
                <div className="space-y-3.5 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-400">Max Advance Payment</span>
                      <span className="text-indigo-400 font-bold font-mono">{(userPolicy.max_advance_payment_percentage * 100).toFixed(0)}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      step="5"
                      value={userPolicy.max_advance_payment_percentage * 100} 
                      onChange={e => setUserPolicy({...userPolicy, max_advance_payment_percentage: parseFloat(e.target.value) / 100})} 
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" 
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-400">Min Return Window</span>
                      <span className="text-indigo-400 font-bold font-mono">{userPolicy.min_return_window_days} Days</span>
                    </div>
                    <input 
                      type="range" 
                      min="7" 
                      max="90" 
                      step="1"
                      value={userPolicy.min_return_window_days} 
                      onChange={e => setUserPolicy({...userPolicy, min_return_window_days: parseInt(e.target.value)})} 
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" 
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons based on states */}
              {pipelineState === 'idle' && (
                <div className="space-y-3 flex-1 flex flex-col justify-center">
                  <p className="text-xs text-slate-400 text-center px-4 leading-relaxed mb-2">
                    Start the multi-agent pipeline by analyzing today's stock levels and historical order sheets.
                  </p>
                  <button 
                    onClick={startPipeline}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white py-3 rounded-xl font-semibold transition-all shadow-[0_0_20px_rgba(79,70,229,0.25)]"
                  >
                    <Play size={16} /> Analyze Needs (Agent 1)
                  </button>
                </div>
              )}

              {pipelineState === 'analyzing' && (
                <div className="flex flex-col items-center justify-center py-12 flex-1 space-y-3">
                  <RefreshCw className="animate-spin text-indigo-400" size={32} />
                  <p className="text-xs font-semibold animate-pulse text-indigo-300">Auditing warehouses & historical sales...</p>
                </div>
              )}

              {/* Restocked list preview */}
              {Object.keys(categorizedNeeds).length > 0 && pipelineState !== 'idle' && (
                <div className="mb-4 bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-850 px-4 py-2 border-b border-slate-800 flex items-center gap-2 justify-between">
                    <span className="text-xs font-bold text-rose-400 flex items-center gap-1">
                      <AlertTriangle size={12}/> Restock Pipeline Active
                    </span>
                    <span className="text-[10px] bg-rose-500/10 text-rose-400 px-1.5 py-0.5 rounded font-bold">
                      {Object.values(categorizedNeeds).flat().length} items
                    </span>
                  </div>
                  <div className="max-h-[160px] overflow-y-auto custom-scrollbar p-3 space-y-2.5">
                    {Object.entries(categorizedNeeds).map(([cat, items]) => (
                      <div key={cat} className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">{cat}</span>
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px] bg-black/20 px-2 py-1.5 rounded border border-slate-850">
                            <span className="text-slate-300 font-medium">{item.product_name || item.name}</span>
                            <span className="text-rose-400 font-bold font-mono">{item.required_quantity || item.quantity || item.recommended_quantity} units</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pipelineState === 'categories_ready' && (
                <div className="space-y-4 flex-1 flex flex-col">
                  <div className="bg-indigo-900/10 border border-indigo-500/10 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-bold text-indigo-300 uppercase">RFQ Dispatcher (Agent 2)</h4>
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Sender Name</label>
                        <div className="relative">
                          <User size={12} className="absolute left-2.5 top-2.5 text-slate-500" />
                          <input className="w-full bg-black/40 border border-slate-850 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white" value={senderDetails.name} onChange={e => setSenderDetails({...senderDetails, name: e.target.value})} />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Company</label>
                        <div className="relative">
                          <Building size={12} className="absolute left-2.5 top-2.5 text-slate-500" />
                          <input className="w-full bg-black/40 border border-slate-850 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white" value={senderDetails.company} onChange={e => setSenderDetails({...senderDetails, company: e.target.value})} />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 block mb-1">Contact Email</label>
                        <div className="relative">
                          <Mail size={12} className="absolute left-2.5 top-2.5 text-slate-500" />
                          <input className="w-full bg-black/40 border border-slate-850 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white" value={senderDetails.email} onChange={e => setSenderDetails({...senderDetails, email: e.target.value})} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={sendInitialEmails}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-semibold transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] mt-auto"
                  >
                    <Mail size={16} /> Broadcast RFQs
                  </button>
                </div>
              )}

              {pipelineState === 'sending_emails' && (
                <div className="flex flex-col items-center justify-center py-12 flex-1 space-y-3">
                  <Mail className="animate-bounce text-indigo-400" size={32} />
                  <p className="text-xs font-semibold text-slate-300">Dispatching requests for proposals...</p>
                </div>
              )}

              {pipelineState === 'managing_quotes' && (
                <div className="flex-1 flex flex-col justify-center space-y-2">
                  <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-xl p-3 text-center">
                    <span className="text-[11px] text-emerald-400 font-bold block mb-1">Sourcing Console Open</span>
                    <span className="text-[10px] text-slate-400">Quotes are automatically synced in the background. Use the dashboard below to evaluate quotes.</span>
                  </div>
                </div>
              )}

            </div>
          </div>

        </div>

        {/* Manage Quote Returns (Live Dashboard) */}
        {pipelineState === 'managing_quotes' && (
          <div className="bg-slate-900/40 backdrop-blur-md border border-slate-850 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <RefreshCw size={18} className="text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
                <h2 className="text-lg font-bold">Inbound Quote Monitor & Negotiator</h2>
              </div>
              <span className="text-xs text-slate-400 font-mono bg-indigo-500/10 text-indigo-300 px-3 py-1 rounded-full border border-indigo-500/20">
                Auto-Sync Active (Every 6s)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Object.keys(categorizedNeeds).map((cat) => {
                const contacted = contactedSuppliers[cat]?.length || 0;
                const quotesData = receivedQuotes[cat] || [];
                const quotesCount = quotesData.length;
                
                const isWaiting = categoryStatus[cat] === 'waiting';
                const isReviewing = categoryStatus[cat] === 'reviewing';
                const isEvaluating = categoryStatus[cat] === 'evaluating';
                const isCompleted = categoryStatus[cat] === 'completed';
                
                return (
                  <div key={cat} className={`p-5 rounded-xl border flex flex-col h-[340px] transition-all duration-300 ${
                    isCompleted 
                      ? 'bg-emerald-950/10 border-emerald-500/20 shadow-emerald-950/5' 
                      : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                  }`}>
                    {/* Card Title */}
                    <div className="flex justify-between items-start mb-3 border-b border-slate-800 pb-2">
                      <div>
                        <h4 className="font-bold text-sm capitalize text-slate-200 truncate max-w-[120px]">{cat}</h4>
                        <span className="text-[10px] text-slate-500">Quotes: {quotesCount} / {contacted}</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono ${
                        isCompleted 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                          : isEvaluating 
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20 animate-pulse'
                            : isReviewing 
                              ? 'bg-blue-500/15 text-blue-400 border border-blue-500/20'
                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 animate-pulse'
                      }`}>
                        {categoryStatus[cat]?.toUpperCase()}
                      </span>
                    </div>

                    {/* Content Section */}
                    <div className="flex-1 flex flex-col overflow-hidden justify-center">
                      
                      {isWaiting && (
                        <div className="space-y-3 flex flex-col justify-between h-full py-1">
                          <div className="flex flex-col items-center justify-center py-6 text-slate-500 space-y-1">
                            <Clock size={20} className="text-slate-600 animate-pulse" />
                            <span className="text-[11px]">Awaiting vendor responses...</span>
                          </div>
                          
                          <div className="space-y-2 mt-auto">
                            <button 
                              onClick={() => manualRefreshQuotes(cat)} 
                              className="w-full flex items-center justify-center gap-2 py-2 bg-slate-850 hover:bg-slate-800 border border-slate-800 text-[11px] rounded-lg font-semibold transition-all"
                            >
                              <RefreshCw size={12} /> Sync Inbox Now
                            </button>
                            <button 
                              onClick={() => showQuoteReview(cat)} 
                              disabled={quotesCount === 0}
                              className="w-full flex items-center justify-center gap-1.5 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white text-[11px] rounded-lg font-bold transition-all"
                            >
                              Stop waiting & Evaluate <ChevronRight size={12} />
                            </button>
                          </div>
                        </div>
                      )}

                      {isReviewing && (
                        <div className="space-y-3 flex flex-col h-full overflow-hidden py-1">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Proposals Summary:</span>
                          <div className="overflow-y-auto space-y-2 pr-1 custom-scrollbar flex-1 bg-black/10 p-2 rounded-lg border border-slate-850">
                            {quotesData.map((q, idx) => (
                              <div key={idx} className="flex justify-between items-center text-[11px] p-1.5 bg-slate-900/50 rounded border border-slate-850">
                                <span className="font-medium text-slate-300 truncate max-w-[120px]">{q.supplier_name}</span>
                                <span className="text-emerald-400 font-bold font-mono">${q.quoted_amount}</span>
                              </div>
                            ))}
                          </div>
                          
                          <div className="bg-indigo-950/20 p-3 rounded-lg border border-indigo-500/10 text-center mt-auto">
                            <p className="text-[11px] font-semibold text-slate-300 mb-2.5">Deploy Terms Negotiator (Agent 3)?</p>
                            <div className="flex gap-2">
                              <button onClick={() => evaluateQuotes(cat)} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] rounded py-1.5 font-bold transition-all shadow-[0_0_10px_rgba(79,70,229,0.2)]">
                                Yes, Evaluate
                              </button>
                              <button onClick={() => cancelReview(cat)} className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-400 border border-slate-800 text-[11px] rounded py-1.5 transition-colors">
                                No, Wait
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {isEvaluating && (
                        <div className="flex flex-col items-center justify-center gap-2 py-12">
                          <RefreshCw className="animate-spin text-amber-400" size={24} />
                          <span className="text-[11px] text-amber-300 font-semibold tracking-wide animate-pulse">Running Compliance & Counter-offers...</span>
                        </div>
                      )}

                      {isCompleted && (
                        <div className="space-y-2.5 flex flex-col h-full overflow-hidden py-1">
                          <div className="flex items-center gap-1.5 text-emerald-400">
                            <CheckCircle2 size={14} />
                            <span className="text-[11px] font-bold">Agreement Signed</span>
                          </div>
                          
                          <div className="flex-1 overflow-y-auto p-2 bg-black/20 rounded border border-slate-850 font-mono text-[9px] text-slate-300 leading-normal custom-scrollbar whitespace-pre-wrap">
                            {results[cat]?.negotiation_results?.report_block || "Deal acceptance notification sent."}
                          </div>
                          
                          <div className="text-[10px] text-slate-500 bg-slate-900/30 p-1.5 rounded border border-slate-850 flex items-center justify-between">
                            <span>Winner:</span>
                            <span className="font-bold text-indigo-400">{results[cat]?.report?.best_supplier_choice?.supplier_name || "Nexus"}</span>
                          </div>
                        </div>
                      )}

                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default App;
