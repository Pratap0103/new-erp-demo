import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeftRight,
  CheckCircle,
  AlertTriangle,
  Search,
  Scale,
  TrendingDown,
  ChevronRight,
  ClipboardList,
  Briefcase,
  History,
  Filter,
  X,
  User,
  Clock,
} from "lucide-react";
import { useApp } from "../context/AppContext";

export const DepartmentReturn = () => {
  const { stockData, updateStock, jobs, updateJob } = useApp();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedDeptAllocationId, setSelectedDeptAllocationId] = useState("");
  const [formData, setFormData] = useState({
    finishedPartsWeight: "",
    scrapWeight: "",
    dustWeight: "",
    metalLoss: "",
  });
  const [returnCloseStatus, setReturnCloseStatus] = useState<"PartlyReturn" | "CompleteReturn">("PartlyReturn");
  const [recovery, setRecovery] = useState(0);
  const [shortage, setShortage] = useState(0);
  const [showVarianceAlert, setShowVarianceAlert] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [expandedDeptId, setExpandedDeptId] = useState<string | null>(null);

  // Breakdown view state — store only the id, derive live data from context
  const [showBreakdownView, setShowBreakdownView] = useState(false);
  const [selectedJobIdForBreakdown, setSelectedJobIdForBreakdown] = useState<string | null>(null);

  const liveJobForBreakdown = useMemo(() => {
    if (!selectedJobIdForBreakdown) return null;
    return jobs.find(j => j.jobId === selectedJobIdForBreakdown) ?? null;
  }, [jobs, selectedJobIdForBreakdown]);

  // Helper functions
  const formatDate = (date: Date | string) =>
    new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  const formatTime = (date: Date | string) =>
    new Date(date).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  // Global return statistics
  const returnStats = useMemo(() => {
    let totalPendingWeight = 0;
    let totalCompletedWeight = 0;
    let avgRecovery = 0;
    let recoveryCount = 0;

    jobs.forEach((job) => {
      job.departments.forEach((dept) => {
        if (dept.status === "Issued") {
          totalPendingWeight += dept.issuedWeight || 0;
        } else if (dept.status === "Completed") {
          totalCompletedWeight += dept.returnedWeight || 0;
          if (dept.returnAttempts && dept.returnAttempts.length > 0) {
            avgRecovery += dept.returnAttempts[dept.returnAttempts.length - 1].recovery;
            recoveryCount++;
          }
        }
      });
    });

    return {
      pending: totalPendingWeight.toFixed(2),
      completed: totalCompletedWeight.toFixed(2),
      recovery: recoveryCount > 0 ? (avgRecovery / recoveryCount).toFixed(2) : "99.8",
      jobs: jobs.filter((j) => j.stage === "Issued").length,
    };
  }, [jobs]);

  // Filtered jobs for history table
  const filteredGroupedJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchesSearch =
        job.jobId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        job.orderNo.toLowerCase().includes(searchQuery.toLowerCase());
      const hasIssued = job.departments.some(
        (d) => d.status === "Issued" || d.status === "Completed"
      );

      if (statusFilter === "All") return matchesSearch && hasIssued;
      if (statusFilter === "Pending")
        return matchesSearch && job.departments.some((d) => d.status === "Issued");
      if (statusFilter === "Completed")
        return (
          matchesSearch &&
          job.departments.every((d) => d.status === "Completed" || d.status === "Pending")
        );
      return matchesSearch && hasIssued;
    });
  }, [jobs, searchQuery, statusFilter]);

  const selectedJob = jobs.find((job) => job.jobId === selectedJobId);
  const selectedDept = selectedJob?.departments.find((dept) => dept.id === selectedDeptAllocationId);

  // No pre-fill — always start with empty form for new entries

  // Calculate recovery and shortage — cumulative (all past attempts + current form)
  useEffect(() => {
    if (selectedDept) {
      const finished = parseFloat(formData.finishedPartsWeight) || 0;
      const scrap = parseFloat(formData.scrapWeight) || 0;
      const dust = parseFloat(formData.dustWeight) || 0;
      const metalLoss = parseFloat(formData.metalLoss) || 0;
      const currentEntryTotal = finished + scrap + dust + metalLoss;

      // Sum all previous attempts
      const pastTotal = (selectedDept.returnAttempts || []).reduce((sum: number, a: any) => {
        return sum + (parseFloat(a.finishedPartsWeight) || 0)
          + (parseFloat(a.scrapWeight) || 0)
          + (parseFloat(a.dustWeight) || 0)
          + (parseFloat(a.metalLoss) || 0);
      }, 0);

      const cumulativeReturned = pastTotal + currentEntryTotal;
      const issuedWeight = selectedDept.issuedWeight ?? 1;
      const shortageAmount = issuedWeight - cumulativeReturned;
      const recoveryPercent = (cumulativeReturned / issuedWeight) * 100;

      setShortage(parseFloat(shortageAmount.toFixed(3)));
      setRecovery(parseFloat(recoveryPercent.toFixed(2)));
      setShowVarianceAlert(currentEntryTotal > 0 && recoveryPercent < 98);
    }
  }, [formData, selectedDept]);

  // Open return modal directly for a specific department
  const handleReturnDirectly = (jobId: string, deptId: string) => {
    setSelectedJobId(jobId);
    setSelectedDeptAllocationId(deptId);
    setFormData({ finishedPartsWeight: "", scrapWeight: "", dustWeight: "", metalLoss: "" });
    setReturnCloseStatus("PartlyReturn");
    setRecovery(0);
    setShortage(0);
    setShowVarianceAlert(false);
    setShowReturnModal(true);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDept || !selectedJob) return;

    // Per-entry recovery (only this form's numbers)
    const finished = parseFloat(formData.finishedPartsWeight) || 0;
    const scrap = parseFloat(formData.scrapWeight) || 0;
    const dust = parseFloat(formData.dustWeight) || 0;
    const metalLoss = parseFloat(formData.metalLoss) || 0;
    const entryTotal = finished + scrap + dust + metalLoss;
    const issuedWeight = selectedDept.issuedWeight ?? 1;
    const entryRecovery = parseFloat(((entryTotal / issuedWeight) * 100).toFixed(2));
    const entryShortage = parseFloat((issuedWeight - entryTotal).toFixed(3));

    const returnAttempt = {
      attemptDate: new Date(),
      finishedPartsWeight: formData.finishedPartsWeight,
      scrapWeight: formData.scrapWeight,
      dustWeight: formData.dustWeight,
      metalLoss: formData.metalLoss,
      recovery: entryRecovery,
      shortage: entryShortage,
    };

    const isComplete = returnCloseStatus === "CompleteReturn";

    const updatedDepartments = selectedJob.departments.map((dept) => {
      if (dept.id === selectedDeptAllocationId) {
        const existingAttempts = dept.returnAttempts || [];
        return {
          ...dept,
          status: isComplete ? ("Completed" as const) : ("Issued" as const),
          returnedWeight: (dept.returnedWeight || 0) + finished,
          returnAttempts: [...existingAttempts, returnAttempt],
        };
      }
      return dept;
    });

    const allCompleted = updatedDepartments.every(
      (dept) => dept.status === "Completed" || dept.status === "Pending"
    );

    if (isComplete) {
      const metalTypeFromIssue = selectedDept.meltingType || selectedJob.metalType;
      const stockUpdates: Partial<typeof stockData> = {};
      if (scrap > 0 && metalTypeFromIssue) {
        switch (metalTypeFromIssue) {
          case "24K_999": stockUpdates.stock24K_999 = stockData.stock24K_999 + scrap; break;
          case "24K_995": stockUpdates.stock24K_995 = stockData.stock24K_995 + scrap; break;
          case "22K": stockUpdates.stock22K = stockData.stock22K + scrap; break;
          case "20K": stockUpdates.stock20K = stockData.stock20K + scrap; break;
          case "18K": stockUpdates.stock18K = stockData.stock18K + scrap; break;
        }
      }
      updateStock(stockUpdates);
    }

    updateJob(selectedJobId, {
      departments: updatedDepartments,
      stage: allCompleted ? "Completed" : "Issued",
    });

    // Reset immediately so the breakdown view refreshes
    setShowReturnModal(false);
    setSelectedJobId("");
    setSelectedDeptAllocationId("");
    setFormData({ finishedPartsWeight: "", scrapWeight: "", dustWeight: "", metalLoss: "" });
    setReturnCloseStatus("PartlyReturn");
    setRecovery(0);
    setShortage(0);
    setShowVarianceAlert(false);
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);
  };

  return (
    <div className={`flex flex-col gap-4 h-[calc(100vh-57px-28px-2rem)] md:h-[calc(100vh-57px-28px-3rem)] relative animate-in fade-in duration-500 ${showBreakdownView ? 'overflow-hidden' : ''}`}>
      {/* Background accent */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50/50 rounded-full blur-3xl -z-10 opacity-60" />

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" />
          <div className="relative bg-white rounded-3xl shadow-2xl p-8 max-w-sm w-full border border-white animate-in zoom-in-95 duration-300">
            <div className="text-center space-y-4">
              <div className="mx-auto flex items-center justify-center h-20 w-20 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-700 shadow-xl shadow-green-200">
                <CheckCircle className="h-10 w-10 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-gray-900 uppercase tracking-tight">Receipt Recorded</h3>
                <p className="text-[12px] font-black text-gray-400 uppercase tracking-widest mt-1">Digital Ledger Updated Successfully</p>
              </div>
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <p className="text-[12px] font-black text-gray-500 uppercase tracking-widest mb-1">Final Recovery</p>
                <span className="text-4xl font-black text-green-600 tracking-tighter">{recovery.toFixed(2)}%</span>
              </div>
              <div className="pt-2">
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-green-500 transition-all duration-[4000ms] linear w-full origin-left animate-shrink" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
        {[
          { label: "Pending Weight", value: returnStats.pending, unit: "g", icon: Scale, color: "orange" },
          { label: "Total Received", value: returnStats.completed, unit: "g", icon: CheckCircle, color: "amber" },
          { label: "Avg Recovery", value: returnStats.recovery, unit: "%", icon: TrendingDown, color: "orange" },
          { label: "Open Jobs", value: returnStats.jobs, unit: "Units", icon: ClipboardList, color: "amber" },
        ].map((stat, idx) => (
          <div key={idx} className="bg-[#fffbeb] p-3.5 rounded-xl border border-orange-100/50 shadow-sm relative overflow-hidden group">
            <div className="absolute -right-3 -top-3 w-16 h-16 bg-orange-200/10 rounded-full group-hover:scale-110 transition-transform" />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[13px] font-bold text-orange-800/60 uppercase tracking-widest leading-none">{stat.label}</p>
                <div className="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center shadow-md shadow-orange-100">
                  <stat.icon className="w-3.5 h-3.5 text-white" />
                </div>
              </div>
              <p className="text-xl font-bold text-gray-900 tracking-tight leading-none">
                {stat.value}
                <span className="text-[12px] ml-1 text-gray-400 font-bold">{stat.unit}</span>
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Low Recovery Alert */}
      {showVarianceAlert && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-4 duration-500 mx-1 shadow-sm">
          <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <p className="text-base font-black text-red-900 uppercase tracking-tight">Critical Variance Detected</p>
            <p className="text-[12px] font-bold text-red-600/70 uppercase tracking-widest leading-relaxed">
              Recovery is {recovery}% (Threshold: 98%). System will flag this for management audit.
            </p>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {showReturnModal && selectedDept && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 md:p-10 overflow-hidden">
          <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowReturnModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center shadow-sm">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900 uppercase tracking-wider">New Receipt Entry</h3>
                  <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">
                    {selectedJob?.orderNo} · {selectedDept.dept} Dept
                  </p>
                </div>
              </div>
              <button onClick={() => setShowReturnModal(false)} className="p-1 hover:bg-gray-100 rounded-md transition-colors">
                <X className="w-4 h-4 text-gray-400 hover:text-gray-900" />
              </button>
            </div>

            {/* Form Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
              <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
                {/* Job Info Strip */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex flex-col">
                    <span className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Order / Job ID</span>
                    <span className="text-[12px] font-black text-gray-900">
                      {selectedJob?.orderNo} <span className="text-gray-400 ml-1 font-mono">({selectedJob?.jobId.slice(-6)})</span>
                    </span>
                  </div>
                  <div className="flex gap-4">
                    <div className="text-right">
                      <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Karigar</p>
                      <p className="text-[12px] font-black text-gray-900 uppercase">{selectedDept.karigarAssigned || "N/A"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Expect Weight</p>
                      <p className="text-[12px] font-black text-orange-600">
                        {selectedDept.expectedReturn ? parseFloat(selectedDept.expectedReturn).toFixed(2) : "0.00"}g
                      </p>
                    </div>
                  </div>
                </div>

                {/* Calculations Strip — cumulative view */}
                <div className="grid grid-cols-2 gap-2">
                  <div className={`px-3 py-2 rounded-lg border flex flex-col ${shortage > 0 ? 'bg-red-50/50 border-red-100' : 'bg-gray-50 border-gray-100'}`}>
                    <span className="text-[12px] font-bold text-gray-400 uppercase">Shortage (Cumulative)</span>
                    <span className={`text-base font-black ${shortage > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                      {shortage > 0 ? shortage.toFixed(3) : "0.000"}g
                    </span>
                    {(selectedDept?.returnAttempts?.length ?? 0) > 0 && (
                      <span className="text-[11px] text-gray-400 mt-0.5">Incl. {selectedDept!.returnAttempts!.length} past entr{selectedDept!.returnAttempts!.length > 1 ? 'ies' : 'y'}</span>
                    )}
                  </div>
                  <div className={`px-3 py-2 rounded-lg border flex flex-col ${showVarianceAlert ? 'bg-red-50/50 border-red-100' : 'bg-green-50/50 border-green-100'}`}>
                    <span className="text-[12px] font-bold text-gray-400 uppercase">Recovery % (Cumulative)</span>
                    <span className={`text-base font-black ${showVarianceAlert ? 'text-red-600' : 'text-green-700'}`}>
                      {recovery}%
                    </span>
                    {(selectedDept?.returnAttempts?.length ?? 0) > 0 && (
                      <span className="text-[11px] text-gray-400 mt-0.5">vs {(selectedDept?.issuedWeight ?? 0).toFixed(2)}g issued</span>
                    )}
                  </div>
                </div>

                {/* Form Inputs */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Finished Net *", name: "finishedPartsWeight" },
                    { label: "Scrap Metal", name: "scrapWeight" },
                    { label: "Dust Weight", name: "dustWeight" },
                    { label: "Metal Loss", name: "metalLoss" },
                  ].map((field) => (
                    <div key={field.name} className="flex flex-col gap-1">
                      <label className="text-[12px] font-bold text-gray-500 uppercase tracking-widest ml-0.5">{field.label}</label>
                      <input
                        type="number"
                        name={field.name}
                        value={(formData as any)[field.name]}
                        onChange={handleChange}
                        required={field.name === "finishedPartsWeight"}
                        step="0.001"
                        className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-base font-bold outline-none transition-all focus:border-orange-500 focus:bg-white"
                        placeholder="0.000"
                      />
                    </div>
                  ))}
                </div>

                {/* Return Close Status — dropdown */}
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-bold text-gray-500 uppercase tracking-widest ml-0.5">Return Type</label>
                  <select
                    value={returnCloseStatus}
                    onChange={e => setReturnCloseStatus(e.target.value as "PartlyReturn" | "CompleteReturn")}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[13px] font-semibold outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 transition-all"
                  >
                    <option value="PartlyReturn">Partly Return</option>
                    <option value="CompleteReturn">Complete Return</option>
                  </select>
                  {returnCloseStatus === "PartlyReturn" && (
                    <p className="text-[11px] text-orange-500 mt-0.5 ml-0.5">Entry saved as partial — department stays open for further returns.</p>
                  )}
                  {returnCloseStatus === "CompleteReturn" && (
                    <p className="text-[11px] text-green-600 mt-0.5 ml-0.5">Department will be marked as fully returned and closed.</p>
                  )}
                </div>

                {/* Past Entries for this department — shows per-entry Shortage & Recovery */}
                {selectedDept && selectedDept.returnAttempts && selectedDept.returnAttempts.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Past Entries ({selectedDept.returnAttempts.length})</span>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                      {selectedDept.returnAttempts.map((attempt: any, idx: number) => {
                        const entryTotal = (parseFloat(attempt.finishedPartsWeight) || 0)
                          + (parseFloat(attempt.scrapWeight) || 0)
                          + (parseFloat(attempt.dustWeight) || 0)
                          + (parseFloat(attempt.metalLoss) || 0);
                        const iw = selectedDept.issuedWeight ?? 1;
                        const entryRecovery = attempt.recovery ?? parseFloat(((entryTotal / iw) * 100).toFixed(2));
                        const entryShortage = attempt.shortage ?? parseFloat((iw - entryTotal).toFixed(3));
                        return (
                          <div key={idx} className="p-2 bg-gray-50 rounded-lg border border-gray-100 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-gray-400 uppercase">#{idx + 1}</span>
                              <div className="flex gap-2">
                                <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${entryShortage > 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>Shortage: {entryShortage > 0 ? entryShortage.toFixed(3) : '0.000'}g</span>
                                <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${entryRecovery < 98 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>Recovery: {entryRecovery}%</span>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                              <span className="text-[11px] text-gray-500">Finished: <span className="text-gray-700">{attempt.finishedPartsWeight}g</span></span>
                              <span className="text-[11px] text-gray-500">Scrap: <span className="text-gray-700">{attempt.scrapWeight || "0"}g</span></span>
                              <span className="text-[11px] text-gray-500">Dust: <span className="text-gray-700">{attempt.dustWeight || "0"}g</span></span>
                              <span className="text-[11px] text-gray-500">Loss: <span className="text-gray-700">{attempt.metalLoss || "0"}g</span></span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowReturnModal(false)}
                    className="px-3 py-1.5 text-gray-400 font-bold text-[13px] uppercase hover:text-gray-600 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!formData.finishedPartsWeight}
                    className="px-5 py-1.5 bg-orange-500 text-white rounded-lg font-bold text-[13px] uppercase shadow-sm hover:bg-orange-600 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <CheckCircle className="w-3 h-3" />
                    Save Entry
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-1 pb-20 md:pb-6 space-y-6">
        {/* Receipt Record History Section */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-orange-500" />
              <h3 className="text-base font-black text-gray-900 uppercase tracking-tight">Return History Overview</h3>
            </div>
            <button className="px-3 py-1.5 bg-orange-500 text-white text-[13px] font-bold rounded-lg shadow-sm hover:bg-orange-600 transition-all uppercase tracking-widest">
              Export Report
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col transition-all">
            {/* Filters */}
            <div className="px-4 py-2 border-b border-gray-100 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <div className="flex items-center gap-1.5 bg-orange-50 px-2 py-1 rounded-md border border-orange-100">
                  <ClipboardList className="w-3.5 h-3.5 text-orange-600" />
                  <span className="text-[13px] font-bold text-orange-700 uppercase">Records</span>
                  <span className="bg-orange-200 text-orange-800 text-[12px] font-bold px-1 rounded-full">{filteredGroupedJobs.length}</span>
                </div>
                <div className="relative group w-full max-w-[200px]">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search orders..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-[12px] font-bold outline-none focus:ring-2 focus:ring-orange-50 focus:border-orange-400 transition-all"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Filter className="w-4 h-4 text-gray-400" />
                <div className="flex bg-gray-100 p-0.5 rounded-lg">
                  {["All", "Pending", "Completed"].map((status) => (
                    <button
                      key={status}
                      onClick={() => setStatusFilter(status)}
                      className={`px-3 py-1 rounded-md text-[13px] font-bold uppercase tracking-wider transition-all ${statusFilter === status ? "bg-white text-blue-600 shadow-xs" : "text-gray-400 hover:text-gray-600"}`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#fcfcfc] border-b border-gray-100 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest w-[15%]">Timestamp</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest w-[20%]">Order Details</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest text-center w-[15%]">Workflow</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest text-center w-[10%]">Metal</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest text-center w-[15%]">Gross Weight</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest text-center w-[15%]">Status</th>
                    <th className="px-4 py-2.5 text-[13px] font-bold text-gray-400 uppercase tracking-widest text-right w-[10%]">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredGroupedJobs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center text-gray-400 italic font-medium">No records found.</td>
                    </tr>
                  ) : (
                    filteredGroupedJobs.map((job) => {
                      const completedCount = job.departments.filter((d) => d.status === "Completed").length;
                      const issuedCount = job.departments.filter((d) => d.status === "Issued" || d.status === "Completed").length;
                      const isFullyReturned = completedCount === issuedCount && issuedCount > 0;

                      return (
                        <tr key={job.jobId} className="hover:bg-orange-50/30 transition-colors group">
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="text-[12px] text-gray-900">{formatDate(job.createdAt)}</span>
                              <span className="text-[13px] text-gray-400 uppercase tracking-tight">{formatTime(job.createdAt)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 bg-gray-100 rounded-md flex items-center justify-center">
                                <Briefcase className="w-2.5 h-2.5 text-orange-500" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[12px] text-gray-900">{job.orderNo}</span>
                                <span className="text-[12px] text-gray-400 font-mono tracking-tighter">{job.jobId}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex -space-x-1 justify-center">
                              {job.departments.filter((d) => d.status !== "Pending").slice(0, 3).map((d, i) => (
                                <div key={i} title={d.dept} className={`w-4 h-4 rounded-full border border-white flex items-center justify-center text-[12px] font-bold text-white ${d.status === "Completed" ? "bg-green-500" : "bg-blue-500"}`}>
                                  {d.dept.charAt(0)}
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-1.5 py-0.5 bg-yellow-50 text-yellow-700 text-[12px] rounded-md border border-yellow-100">{job.metalType}</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col">
                              <span className="text-[13px] text-gray-900">{job.totalWeight}</span>
                              <span className="text-[12px] text-gray-400 uppercase">Grams</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`px-1.5 py-0.5 rounded-md text-[12px] font-bold uppercase ${isFullyReturned ? "bg-green-50 text-green-600" : "bg-orange-50 text-orange-600"}`}>
                                {completedCount}/{issuedCount} Returned
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedJobIdForBreakdown(job.jobId);
                                setShowBreakdownView(true);
                              }}
                              className="text-blue-600 text-[13px] font-bold uppercase tracking-widest hover:underline px-1"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredGroupedJobs.length === 0 ? (
                <div className="px-6 py-12 text-center text-gray-400 italic text-base">No records found.</div>
              ) : (
                filteredGroupedJobs.map((job) => {
                  const completedCount = job.departments.filter((d) => d.status === "Completed").length;
                  const issuedCount = job.departments.filter((d) => d.status === "Issued" || d.status === "Completed").length;
                  const isFullyReturned = completedCount === issuedCount && issuedCount > 0;

                  return (
                    <div key={job.jobId} className="p-5 space-y-5">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center text-orange-600 font-black text-lg border border-orange-100 shadow-inner">
                            {job.orderNo.charAt(job.orderNo.length - 1)}
                          </div>
                          <div>
                            <h4 className="text-base font-black text-gray-900 uppercase tracking-tight">{job.orderNo}</h4>
                            <p className="text-[12px] font-mono text-gray-400 uppercase tracking-tighter">{job.jobId}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[12px] font-black text-gray-900 tracking-tight">{formatDate(job.createdAt)}</p>
                          <p className="text-[13px] font-bold text-gray-400 uppercase tracking-widest">{formatTime(job.createdAt)}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { label: "Metal", value: job.metalType, cls: "text-amber-700" },
                          { label: "Weight", value: `${job.totalWeight}g`, cls: "text-gray-900" },
                          { label: "Stock", value: "Issued", cls: "text-green-600" },
                        ].map((item) => (
                          <div key={item.label} className="bg-gray-50/50 p-3 rounded-xl text-center border border-gray-100 shadow-sm">
                            <p className="text-[12px] font-black text-gray-400 uppercase mb-1.5 tracking-widest">{item.label}</p>
                            <span className={`text-[12px] font-black uppercase tracking-tighter ${item.cls}`}>{item.value}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-6 pt-2">
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-[13px] font-black text-gray-400 uppercase tracking-widest">Receipt</span>
                            <span className="text-[13px] font-black text-orange-600">{completedCount}/{issuedCount} Returned</span>
                          </div>
                          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden border border-gray-50 shadow-inner">
                            <div
                              className={`h-full transition-all duration-700 ${isFullyReturned ? "bg-green-500" : "bg-blue-600"}`}
                              style={{ width: `${(completedCount / (issuedCount || 1)) * 100}%` }}
                            />
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedJobIdForBreakdown(job.jobId);
                            setShowBreakdownView(true);
                          }}
                          className="px-6 py-2.5 bg-orange-500 text-white text-[12px] font-black rounded-xl uppercase tracking-[0.15em] shadow-lg shadow-orange-100 active:scale-95 transition-all outline-none"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Job Breakdown View */}
      {showBreakdownView && liveJobForBreakdown && (
        <div className="absolute inset-0 z-[60] flex flex-col bg-white animate-in fade-in slide-in-from-right duration-300 ring-1 ring-gray-200">
          {/* Top Bar */}
          <div className="px-4 py-2.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between bg-white shrink-0 gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowBreakdownView(false)}
                className="p-1.5 hover:bg-gray-100 rounded-md transition-all"
              >
                <ChevronRight className="w-4 h-4 text-gray-400 rotate-180" />
              </button>
              <div>
                <h2 className="text-base font-black text-gray-900 uppercase">Return Ledger</h2>
                <p className="text-[12px] text-gray-400 uppercase tracking-widest">Select a department to process return</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 bg-orange-50 border border-orange-100 rounded-lg flex items-center gap-3">
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold text-orange-400 uppercase tracking-widest">Order</span>
                  <span className="text-[12px] text-orange-700">{liveJobForBreakdown.orderNo}</span>
                </div>
                <div className="w-px h-5 bg-orange-200" />
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold text-orange-400 uppercase tracking-widest">Weight</span>
                  <span className="text-[12px] text-orange-700">{liveJobForBreakdown.totalWeight}g</span>
                </div>
              </div>
              <button
                onClick={() => setShowBreakdownView(false)}
                className="p-1.5 bg-gray-100 text-gray-500 rounded-md hover:bg-gray-200 transition-all shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Department Cards */}
          <div className="flex-1 overflow-y-auto bg-gray-50/50 p-4 space-y-2 custom-scrollbar">
            {liveJobForBreakdown.departments
              .filter((dept: any) => dept.status === "Issued" || dept.status === "Completed")
              .map((dept: any) => {
                const liveDept = dept;

                return (
                  <div key={dept.id} className="flex flex-col gap-1">
                    {/* Main dept card row */}
                    <div className="bg-white rounded-lg border border-gray-100 shadow-xs hover:shadow-sm transition-all p-3 flex flex-col sm:flex-row sm:items-center gap-4">
                      {/* Timestamp */}
                      <div className="flex flex-col w-24 shrink-0 px-2 border-r border-gray-50">
                        <span className="text-[12px] text-gray-900">{formatDate(liveJobForBreakdown.createdAt)}</span>
                        <span className="text-[12px] text-gray-400 uppercase">{formatTime(liveJobForBreakdown.createdAt)}</span>
                      </div>

                      {/* Dept & Metal Pill */}
                      <div className="flex items-center gap-2 w-44">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[13px] rounded-md uppercase border border-blue-100/50">
                          {liveDept.dept}
                        </span>
                        <span className="px-2 py-0.5 bg-yellow-50 text-amber-700 text-[12px] rounded-md border border-yellow-100/50 uppercase">
                          {liveJobForBreakdown.metalType}
                        </span>
                      </div>

                      {/* Weight */}
                      <div className="flex-1 flex flex-col items-center">
                        <span className="text-base font-black text-blue-600">
                          {(liveDept.issuedWeight || 0).toFixed(2)}<span className="text-[12px] ml-0.5">g</span>
                        </span>
                        <span className="text-[12px] text-gray-300 uppercase tracking-widest leading-none">Issued Weight</span>
                      </div>

                      {/* Karigar */}
                      <div className="flex-1">
                        {liveDept.karigarAssigned ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-gray-50 rounded-md flex items-center justify-center">
                              <User className="w-3 h-3 text-gray-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] text-gray-700 truncate">{liveDept.karigarAssigned}</p>
                              <p className="text-[12px] text-gray-400 uppercase">Verified</p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[12px] italic text-gray-300 uppercase tracking-widest">No karigar</span>
                        )}
                      </div>

                      {/* Return Entries badge (clickable toggle) */}
                      {liveDept.returnAttempts && liveDept.returnAttempts.length > 0 && (
                        <button
                          onClick={() => setExpandedDeptId(expandedDeptId === liveDept.id ? null : liveDept.id)}
                          className="flex items-center gap-1 px-2 py-0.5 bg-purple-50 border border-purple-100 rounded-md hover:bg-purple-100 transition-colors"
                        >
                          <History className="w-2.5 h-2.5 text-purple-500" />
                          <span className="text-[12px] text-purple-600 uppercase">
                            {liveDept.returnAttempts.length} Entr{liveDept.returnAttempts.length > 1 ? "ies" : "y"}
                          </span>
                        </button>
                      )}

                      {/* Action Button */}
                      <div className="sm:w-36 shrink-0 flex justify-end">
                        {liveDept.status === "Completed" ? (
                          <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-600 text-[12px] rounded-md border border-green-100 uppercase tracking-widest w-full justify-center">
                            <CheckCircle className="w-3 h-3" />
                            Returned
                          </div>
                        ) : (
                          <button
                            onClick={() => handleReturnDirectly(liveJobForBreakdown.jobId, liveDept.id)}
                            className="px-4 py-1.5 bg-orange-500 text-white text-[13px] rounded-md uppercase tracking-widest shadow-sm hover:bg-orange-600 active:scale-95 transition-all w-full text-center"
                          >
                            Return Gold
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expanded Entry Records */}
                    {expandedDeptId === liveDept.id && liveDept.returnAttempts && liveDept.returnAttempts.length > 0 && (
                      <div className="ml-2 mr-2 rounded-lg border border-purple-100 bg-purple-50/40 overflow-hidden">
                        <div className="px-3 py-1.5 border-b border-purple-100 flex items-center gap-2">
                          <History className="w-3 h-3 text-purple-400" />
                          <span className="text-[11px] text-purple-500 uppercase tracking-wider">Return Entries — {liveDept.dept} Dept</span>
                        </div>
                        <div className="divide-y divide-purple-100/60">
                          {liveDept.returnAttempts.map((attempt: any, idx: number) => (
                            <div key={idx} className="px-3 py-2 flex flex-wrap gap-x-5 gap-y-0.5 items-center">
                              <span className="text-[11px] text-purple-400 w-5">#{idx + 1}</span>
                              <span className="text-[11px] text-gray-500">Finished: <span className="text-gray-700">{attempt.finishedPartsWeight}g</span></span>
                              <span className="text-[11px] text-gray-500">Scrap: <span className="text-gray-700">{attempt.scrapWeight || "0"}g</span></span>
                              <span className="text-[11px] text-gray-500">Dust: <span className="text-gray-700">{attempt.dustWeight || "0"}g</span></span>
                              <span className="text-[11px] text-gray-500">Loss: <span className="text-gray-700">{attempt.metalLoss || "0"}g</span></span>
                              <span className="text-[11px] text-green-600 ml-auto">{attempt.recovery}% recovery</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

            {liveJobForBreakdown.departments.filter((d: any) => d.status === "Issued" || d.status === "Completed").length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-300">
                <Clock className="w-12 h-12" />
                <p className="text-base">No issued departments found for this job.</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-3 bg-white border-t border-gray-100 flex items-center justify-between shrink-0">
            <div className="text-[12px] text-gray-400 uppercase tracking-widest italic">
              Return Ledger | {liveJobForBreakdown.departments.filter((d: any) => d.status !== "Pending").length} dept(s) in process
            </div>
            <button
              onClick={() => setShowBreakdownView(false)}
              className="px-6 py-1.5 bg-gray-900 text-white rounded-md text-[12px] uppercase tracking-widest shadow-sm hover:bg-gray-800 transition-all active:scale-95"
            >
              Exit Review
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentReturn;