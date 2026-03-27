import { useState, useMemo } from "react";
import {
  ArrowRightLeft,
  CheckCircle,
  TrendingUp,
  Package,
  Clock,
  CheckSquare,
  AlertCircle,
  Plus,
  Search,
  X,
  User,
  Layers,
  Briefcase,
  Activity,
  History,
  ChevronRight,
  Eye,
  Printer,
  Download,
  Layout,
  FileText
} from "lucide-react";
import { useApp } from "../context/AppContext";

const karigars = [
  "Rajesh Kumar",
  "Suresh Patel",
  "Amit Shah",
  "Vijay Singh",
  "Rahul Mehta",
  "Anil Verma",
  "Prakash Jain",
  "Deepak Kumar",
];

const authorizers = [
  "Mr. Ramesh Patel",
  "Mr. Kiran Shah",
  "Ms. Priya Desai",
  "Mr. Nilesh Modi",
  "Ms. Sneha Joshi",
];

export const DepartmentIssue = () => {
  const { stockData, updateStock, jobs, updateJob } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [selectedDept, setSelectedDept] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [
    selectedDeptAllocationId,
    setSelectedDeptAllocationId,
  ] = useState("");

  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [activeTab, setActiveTab] = useState<"Pending" | "History">("Pending");
  const [formData, setFormData] = useState({
    goldIssued: "",
    karigarAssigned: "",
    meltingType: "22K",
    authorizedBy: "",
  });

  const [showSuccess, setShowSuccess] = useState(false);
  const [expandedDept, setExpandedDept] = useState<string | null>(null);

  // Derive history for the history table
  const allAllocations = useMemo(() => {
    return jobs.flatMap(job =>
      job.departments.map(dept => ({
        ...dept,
        jobId: job.jobId,
        orderNo: job.orderNo,
        jobMetalType: job.metalType,
        customer: job.customer,
        jobCreatedAt: job.createdAt
      }))
    ).sort((a, b) => new Date(b.jobCreatedAt).getTime() - new Date(a.jobCreatedAt).getTime());
  }, [jobs]);

  const filteredGroupedJobs = useMemo(() => {
    return jobs.filter(job => {
      // 1. Tab Filter (Primary)
      if (activeTab === "Pending") {
        // Show if any department is not yet fully issued (has remaining balance)
        if (!job.departments.some(d => (d.issuedWeight || 0) < (parseFloat(d.plannedWeight) - 0.001))) return false;
      } else if (activeTab === "History") {
        // Show if any department has some history (gold already issued)
        if (!job.departments.some(d => (d.issuedWeight || 0) > 0)) return false;
      }

      // 2. Search Filter
      const q = search.toLowerCase();
      const matchSearch = !q || job.orderNo.toLowerCase().includes(q) || job.jobId.toLowerCase().includes(q) || (job.customer && job.customer.toLowerCase().includes(q));
      if (!matchSearch) return false;

      // 3. Dept Filter
      const matchDept = !filterDept || job.departments.some(d => d.dept === filterDept);
      if (!matchDept) return false;

      // 4. Status Filter (Secondary)
      if (filterStatus) {
        if (filterStatus === "Pending" && !job.departments.some(d => (d.issuedWeight || 0) < (parseFloat(d.plannedWeight) - 0.001))) return false;
        else if (filterStatus === "Issued" && !job.departments.some(d => (d.issuedWeight || 0) > 0)) return false;
        else if (filterStatus === "Returned" && !job.departments.some(d => d.status === "Returned")) return false;
      }

      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [jobs, search, filterDept, filterStatus, activeTab]);

  // Get all jobs that have departments that are not yet fully issued (cumulative issued < planned)
  const availableJobs = useMemo(() => {
    return jobs.filter((job) =>
      job.departments.some((dept) => (dept.issuedWeight || 0) < parseFloat(dept.plannedWeight)),
    );
  }, [jobs]);

  const filteredJobsForSelection = useMemo(() => {
    if (!selectedDept) return availableJobs;
    return availableJobs.filter((job) =>
      job.departments.some(
        (dept) =>
          dept.dept === selectedDept &&
          (dept.issuedWeight || 0) < parseFloat(dept.plannedWeight),
      ),
    );
  }, [availableJobs, selectedDept]);

  const selectedJob = jobs.find(
    (job) => job.jobId === selectedJobId,
  );

  // Calculate comprehensive statistics
  const stats = useMemo(() => {
    const totalJobs = jobs.length;
    const completeJobs = jobs.filter(
      (job) =>
        job.departments.length > 0 &&
        job.departments.every(
          (dept) =>
            dept.status === "Returned" ||
            dept.status === "Completed",
        ),
    ).length;

    const pendingJobs = jobs.filter((job) =>
      job.departments.some((dept) => dept.status === "Pending"),
    ).length;

    const deptStats = ["Die", "Taar", "Chain", "KDM"].map(
      (deptName) => {
        const allDepts = jobs.flatMap((job) =>
          job.departments
            .filter((d) => d.dept === deptName)
            .map((d) => ({
              ...d,
              jobMetalType: job.metalType,
            })),
        );

        const totalCount = allDepts.length;
        const issuePending = allDepts.filter((d) => d.status === "Pending").length;
        const returnPending = allDepts.filter((d) => d.status === "Issued").length;

        const totalIssuePendingWeight = allDepts
          .filter((d) => d.status === "Pending")
          .reduce((sum, d) => sum + (parseFloat(d.plannedWeight) || 0), 0);

        const totalPlannedWeight = allDepts.reduce(
          (sum, d) => sum + (parseFloat(d.plannedWeight) || 0), 0);

        const totalReturnPendingWeight = allDepts
          .filter((d) => d.status === "Issued")
          .reduce((sum, d) => sum + (d.issuedWeight || 0), 0);

        const meltingTypes = ["24K", "22K", "20K", "18K"];
        const meltingTypeBreakdown = meltingTypes
          .map((metalType) => {
            const depts = allDepts.filter((d) => d.jobMetalType === metalType);
            return {
              type: metalType,
              count: depts.length,
              totalWeight: depts.reduce((sum, d) => sum + (parseFloat(d.plannedWeight) || 0), 0),
              issuePendingCount: depts.filter((d) => d.status === "Pending").length,
              issuePendingWeight: depts.filter((d) => d.status === "Pending").reduce((sum, d) => sum + (parseFloat(d.plannedWeight) || 0), 0),
              returnPendingCount: depts.filter((d) => d.status === "Issued").length,
              returnPendingWeight: depts.filter((d) => d.status === "Issued").reduce((sum, d) => sum + (d.issuedWeight || 0), 0),
            };
          })
          .filter((m) => m.count > 0);

        return {
          name: deptName,
          totalCount,
          issuePending,
          returnPending,
          totalIssuePendingWeight,
          totalPlannedWeight,
          totalReturnPendingWeight,
          meltingTypeBreakdown,
        };
      },
    );

    return {
      totalJobs,
      completeJobs,
      pendingJobs,
      deptStats,
    };
  }, [jobs]);

  const handleDeptChange = (dept: string) => {
    setSelectedDept(dept);
    setSelectedJobId("");
    setSelectedDeptAllocationId("");
  };

  const overrideDeptSelection = (dept: string) => {
    setSelectedDept(dept);
  };

  const handleJobChange = (jobId: string) => {
    setSelectedJobId(jobId);
    setSelectedDeptAllocationId("");
    const job = jobs.find((j) => j.jobId === jobId);
    setFormData({
      goldIssued: "",
      karigarAssigned: "",
      meltingType: job?.metalType || "22K",
      authorizedBy: "",
    });
  };

  const handleDeptAllocationChange = (deptId: string) => {
    setSelectedDeptAllocationId(deptId);
    const job = jobs.find((j) => j.jobId === selectedJobId);
    if (job) {
      const dept = job.departments.find((d) => d.id === deptId);
      if (dept) {
        setFormData({
          ...formData,
          goldIssued: "", // User must enter manually
          meltingType: job.metalType || "22K"
        });
      }
    }
  };

  const handleIssueGoldDirectly = (item: any) => {
    setSelectedJobId(item.jobId);
    setSelectedDept(item.dept);
    setSelectedDeptAllocationId(item.id);

    setFormData({
      goldIssued: "", // User must enter manually
      karigarAssigned: "",
      meltingType: item.jobMetalType || "22K",
      authorizedBy: "",
    });

    setShowModal(true);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "goldIssued") {
      const enteredWeight = parseFloat(value) || 0;
      
      // Stock check
      let availableStock = 0;
      if (formData.meltingType === "24K") availableStock = stockData.stock24K;
      else if (formData.meltingType === "22K") availableStock = stockData.stock22K;
      else if (formData.meltingType === "20K") availableStock = stockData.stock20K;
      else if (formData.meltingType === "18K") availableStock = stockData.stock18K;

      if (enteredWeight > availableStock) {
        alert(`Insufficient ${formData.meltingType} stock! Available: ${availableStock}g`);
        return;
      }

      // Remaining weight check
      const job = jobs.find(j => j.jobId === selectedJobId);
      const dept = job?.departments.find(d => d.id === selectedDeptAllocationId);
      if (dept) {
        const remaining = parseFloat(dept.plannedWeight || '0') - (dept.issuedWeight || 0);
        if (enteredWeight > remaining + 0.001) {
          alert(`Issue weight (${enteredWeight}g) exceeds the remaining planned weight (${remaining.toFixed(2)}g)!`);
          return;
        }
      }
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.authorizedBy) { alert("Please select an authorizer"); return; }
    if (!selectedDeptAllocationId) { alert("Please select a department"); return; }

    const issuedWeight = parseFloat(formData.goldIssued);
    const updates: any = {};

    if (formData.meltingType === "24K") updates.stock24K = stockData.stock24K - issuedWeight;
    else if (formData.meltingType === "22K") updates.stock22K = stockData.stock22K - issuedWeight;
    else if (formData.meltingType === "20K") updates.stock20K = stockData.stock20K - issuedWeight;
    else if (formData.meltingType === "18K") updates.stock18K = stockData.stock18K - issuedWeight;

    updateStock(updates);

    const job = jobs.find((j) => j.jobId === selectedJobId);
    if (job) {
      const updatedDepartments = job.departments.map((dept) => {
        if (dept.id === selectedDeptAllocationId) {
          const newIssuedWeight = (dept.issuedWeight || 0) + issuedWeight;
          const newRecord = {
            id: Date.now().toString(),
            issueDate: new Date(),
            issuedWeight: issuedWeight,
            karigarAssigned: formData.karigarAssigned,
            authorizedBy: formData.authorizedBy,
            meltingType: formData.meltingType
          };
          
          return {
            ...dept,
            status: "Issued" as const,
            issuedWeight: newIssuedWeight,
            issueHistory: [...(dept.issueHistory || []), newRecord],
            // For back-compat and single-view apps, keep current fields updated with latest
            karigarAssigned: formData.karigarAssigned,
            meltingType: formData.meltingType,
            authorizedBy: formData.authorizedBy,
          };
        }
        return dept;
      });
      updateJob(job.jobId, { departments: updatedDepartments, stage: "Issued", issuedVia: "department" });
    }

    // Reset form immediately so UI is fresh
    setShowModal(false);
    setSelectedJobId("");
    setSelectedDeptAllocationId("");
    setSelectedDept("");
    setFormData({
      goldIssued: "",
      karigarAssigned: "",
      meltingType: "22K",
      authorizedBy: "",
    });
    // Show success banner briefly
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);
  };

  const formatDate = (date: any) => {
    return new Date(date).toLocaleDateString("en-US", { month: 'short', day: '2-digit', year: 'numeric' });
  };

  const formatTime = (date: any) => {
    return new Date(date).toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-57px-28px-2rem)] md:h-[calc(100vh-57px-28px-3rem)] relative">

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div className="relative bg-white rounded-2xl shadow-2xl p-8 max-sm text-center animate-in zoom-in duration-300">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>
            <h3 className="text-xl font-black text-gray-900 mb-2">Issue Confirmed!</h3>
            <p className="text-base text-gray-500 mb-6">Department ledger and stock have been updated successfully.</p>
            <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 animate-[shrink_4s_linear_forwards]" />
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 pb-12">
        {/* Summary Dashboard: Left Stats + Right Table */}
        <div className="flex flex-col lg:flex-row gap-4 px-1">
          {/* Left Side Boxes */}
          <div className="flex flex-col gap-3 w-full lg:w-52 shrink-0">
            {[
              { label: "Total Orders", value: stats.totalJobs, unit: "Jobs", icon: Package, color: "orange" },
              { label: "Pending", value: stats.pendingJobs, unit: "Dept", icon: Clock, color: "amber" },
              { label: "Complete", value: stats.completeJobs, unit: "Jobs", icon: CheckSquare, color: "orange" },
            ].map((stat, idx) => (
              <div key={idx} className="bg-[#fffbeb] p-3 rounded-xl border border-orange-100/50 shadow-sm relative overflow-hidden group">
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

          {/* Right Side Table Section */}
          <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-600" />
                <h3 className="font-bold text-gray-900 text-[13px] uppercase tracking-tight">Department Wish Breakdown</h3>
              </div>
              <span className="px-2 py-0.5 bg-orange-100 text-orange-700 text-[13px] font-bold rounded-lg uppercase tracking-tighter">Live Summary</span>
            </div>
            <div className="overflow-x-auto flex-1 custom-scrollbar">
              <table className="w-full text-base table-fixed min-w-[800px]">
                <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold text-gray-500 text-[12px] uppercase tracking-wider">Department</th>
                    <th className="px-4 py-3 text-center font-bold text-gray-500 text-[12px] uppercase tracking-wider">Issue Pend.</th>
                    <th className="px-4 py-3 text-center font-bold text-gray-500 text-[12px] uppercase tracking-wider">Ret. Pend.</th>
                    <th className="px-4 py-3 text-center font-bold text-blue-600/70 text-[12px] uppercase tracking-wider">Wght Iss (g)</th>
                    <th className="px-4 py-3 text-center font-bold text-orange-600/70 text-[12px] uppercase tracking-wider">Wght Ret (g)</th>
                    <th className="px-4 py-3 text-center font-bold text-gray-500 text-[12px] uppercase tracking-wider">Planned</th>
                    <th className="px-4 py-3 text-center font-bold text-gray-500 text-[12px] uppercase tracking-wider">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {stats.deptStats.map((dept) => [
                    <tr
                      key={dept.name}
                      onClick={() => setExpandedDept(expandedDept === dept.name ? null : dept.name)}
                      className="hover:bg-amber-50/40 cursor-pointer transition-all duration-200 border-b border-gray-50 last:border-0 group"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900 text-[13px] tracking-tight group-hover:text-amber-600 transition-colors">{dept.name}</span>
                          <Activity className="w-3 h-3 text-gray-200" />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-blue-50 text-blue-600 font-bold text-[12px] border border-blue-100 shadow-xs">
                          {dept.issuePending}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-orange-50 text-orange-600 font-bold text-[12px] border border-orange-100 shadow-xs">
                          {dept.returnPending}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-blue-600 text-[13px]">
                        {dept.totalIssuePendingWeight.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-orange-600 text-[13px]">
                        {dept.totalReturnPendingWeight.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-center font-bold text-gray-900 text-[13px]">
                        {dept.totalPlannedWeight.toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="px-2 py-0.5 bg-gray-50 text-gray-500 text-[13px] font-bold rounded-md border border-gray-100 uppercase tracking-widest">{dept.totalCount}</span>
                      </td>
                    </tr>,
                    expandedDept === dept.name && (
                      <tr key={`${dept.name}-details`} className="bg-gray-50/50">
                        <td colSpan={7} className="px-8 py-4">
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-in slide-in-from-top-2 duration-300">
                            {dept.meltingTypeBreakdown.map((mt) => (
                              <div key={mt.type} className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-base font-black text-gray-900">{mt.type}</span>
                                  <span className="text-[12px] font-bold text-gray-400">{mt.count} JOBS</span>
                                </div>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-[12px] px-1.5 py-1 bg-blue-50/50 rounded">
                                    <span className="text-blue-600 font-bold uppercase tracking-tighter">Issue Pending</span>
                                    <span className="font-black text-blue-700">{mt.issuePendingWeight.toFixed(2)}g</span>
                                  </div>
                                  <div className="flex justify-between text-[12px] px-1.5 py-1 bg-orange-50/50 rounded">
                                    <span className="text-orange-600 font-bold uppercase tracking-tighter">Return Pending</span>
                                    <span className="font-black text-orange-700">{mt.returnPendingWeight.toFixed(2)}g</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )
                  ])}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 2. History Section - Mobile Friendly */}
        <div className="space-y-3 px-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-orange-600" />
                <h3 className="font-bold text-gray-900 text-[13px] uppercase tracking-tight">Issuance Record Ledger</h3>
              </div>
              
              {/* Tabs Section */}
              <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                <button
                  onClick={() => setActiveTab("Pending")}
                  className={`px-4 py-1.5 text-[11px] font-black uppercase tracking-widest rounded-md transition-all ${activeTab === "Pending" ? 'bg-white text-orange-600 shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  Pending
                </button>
                <button
                  onClick={() => setActiveTab("History")}
                  className={`px-4 py-1.5 text-[11px] font-black uppercase tracking-widest rounded-md transition-all ${activeTab === "History" ? 'bg-white text-orange-600 shadow-sm border border-gray-100' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  History
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative group shrink-0">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                <input
                  type="text"
                  placeholder="Quick search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-[12px] font-bold outline-none focus:ring-2 focus:ring-orange-50 w-40 sm:w-56 transition-all"
                />
              </div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-2 py-1.5 bg-white border border-gray-200 rounded-lg text-[13px] font-bold uppercase outline-none focus:ring-2 focus:ring-orange-50 shrink-0"
              >
                <option value="">Status</option>
                <option value="Pending">Pending</option>
                <option value="Issued">Issued</option>
                <option value="Returned">Returned</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-2">
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto custom-scrollbar min-h-[400px]">
              <table className="w-full text-left table-fixed min-w-[1000px]">
                <colgroup>
                  <col className="w-28" /> {/* Timestamp */}
                  <col className="w-32" /> {/* Order ID */}
                  <col className="w-28" /> {/* Depts */}
                  <col className="w-20" /> {/* Metal */}
                  <col className="w-24" /> {/* Weight */}
                  <col className="w-32" /> {/* Progress */}
                  <col className="w-48" /> {/* Actions */}
                </colgroup>
                <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-[12px] font-bold text-gray-500 uppercase tracking-wider">Timestamp</th>
                    <th className="px-4 py-3 text-[12px] font-bold text-gray-500 uppercase tracking-wider">Order / Job ID</th>
                    <th className="px-4 py-3 text-center text-[12px] font-bold text-gray-500 uppercase tracking-wider">Departments</th>
                    <th className="px-4 py-3 text-center text-[12px] font-bold text-gray-500 uppercase tracking-wider">Metal</th>
                    <th className="px-4 py-3 text-center text-[12px] font-bold text-gray-500 uppercase tracking-wider">Weight</th>
                    <th className="px-4 py-3 text-center text-[12px] font-bold text-gray-500 uppercase tracking-wider">Progress</th>
                    <th className="px-4 py-3 text-right text-[12px] font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredGroupedJobs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-32 text-center">
                        <div className="flex flex-col items-center gap-2 opacity-40">
                          <History className="w-12 h-12 text-gray-300" />
                          <p className="text-base font-bold text-gray-400">No issuance records found</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredGroupedJobs.map((job) => {
                      const issuedCount = job.departments.filter(d => d.status !== 'Pending').length;
                      const totalCount = job.departments.length;
                      const isFullyIssued = issuedCount === totalCount && totalCount > 0;

                      return (
                        <tr key={job.jobId} className="hover:bg-amber-50/40 transition-all duration-200 border-b border-gray-50 last:border-0 group">
                          <td className="px-4 py-4">
                            <div className="flex flex-col">
                              <span className="text-[13px] text-gray-900">{formatDate(job.createdAt)}</span>
                              <span className="text-[12px] text-gray-400 group-hover:text-amber-600 transition-colors uppercase tracking-tight">{formatTime(job.createdAt)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <Briefcase className="w-2.5 h-2.5 text-orange-500" />
                                <span className="text-[13px] text-gray-900">{job.orderNo}</span>
                                {job.category && (
                                  <span className="ml-1.5 px-1.5 py-0.5 bg-gray-100 text-gray-500 text-[10px] font-bold rounded-md border border-gray-200 uppercase tracking-tighter">{job.category}</span>
                                )}
                              </div>
                              <div className="flex flex-col ml-4">
                                <span className="text-[12px] font-mono text-gray-400 uppercase tracking-tighter truncate w-32 group-hover:text-gray-600 transition-colors">{job.jobId}</span>
                                {job.karigarName && (
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <User className="w-2.5 h-2.5 text-gray-300" />
                                    <span className="text-[11px] font-bold text-gray-500 italic">{job.karigarName}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <div className="flex -space-x-1.5 justify-center">
                              {job.departments.slice(0, 3).map((d, i) => (
                                <div key={i} title={d.dept} className={`w-5 h-5 rounded-full border border-white flex items-center justify-center text-[12px] font-bold text-white shadow-xs ${d.status === 'Pending' ? 'bg-gray-300' : 'bg-orange-500'
                                  }`}>
                                  {d.dept.charAt(0)}
                                </div>
                              ))}
                              {job.departments.length > 3 && (
                                <div className="w-5 h-5 rounded-full border border-white bg-gray-100 flex items-center justify-center text-[12px] font-bold text-gray-400">
                                  +{job.departments.length - 3}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 bg-yellow-50 text-yellow-700 text-[12px] rounded-full border border-yellow-100">{job.metalType}</span>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <span className="text-[13px] text-gray-900">{job.totalWeight}</span>
                              <span className="text-[13px] text-gray-400 uppercase tracking-tighter">g</span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <div className="w-24 h-1 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-500 ${isFullyIssued ? 'bg-green-500' : 'bg-amber-500'}`}
                                  style={{ width: `${(issuedCount / totalCount) * 100}%` }}
                                />
                              </div>
                              <span className={`text-[13px] font-bold uppercase tracking-tighter ${isFullyIssued ? 'text-green-600' : 'text-amber-600'}`}>
                                {issuedCount}/{totalCount} Depts
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col gap-1.5 items-end">
                              <div className="flex flex-wrap gap-1 justify-end">
                                {job.departments.map((dept) => {
                                  const isPending = (dept.issuedWeight || 0) < parseFloat(dept.plannedWeight);
                                  if (!isPending) return null;
                                  return (
                                    <button
                                      key={dept.id}
                                      onClick={() => handleIssueGoldDirectly({ ...dept, jobId: job.jobId, jobMetalType: job.metalType })}
                                      className="px-2 py-1 bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold rounded uppercase tracking-wider shadow-sm transition-colors whitespace-nowrap"
                                    >
                                      Issue {dept.dept}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile/Tablet Card View */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredGroupedJobs.length === 0 ? (
                <div className="px-5 py-12 text-center text-gray-400 italic text-base">No records found.</div>
              ) : (
                filteredGroupedJobs.map((job) => {
                  const issuedCount = job.departments.filter(d => d.status !== 'Pending').length;
                  const totalCount = job.departments.length;
                  const isFullyIssued = issuedCount === totalCount && totalCount > 0;

                  return (
                    <div key={job.jobId} className="p-5 space-y-5">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-black text-lg border border-blue-100 shadow-inner">
                            {job.orderNo.charAt(job.orderNo.length - 1)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-base font-black text-gray-900 uppercase tracking-tight">{job.orderNo}</h4>
                            </div>
                            <p className="text-[12px] font-mono text-gray-400 uppercase tracking-tighter">{job.jobId}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[12px] font-black text-gray-900 tracking-tight">{formatDate(job.createdAt)}</p>
                          <p className="text-[13px] font-bold text-gray-400 uppercase tracking-widest">{formatTime(job.createdAt)}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="bg-gray-50/50 p-3 rounded-xl text-center border border-gray-100 shadow-sm">
                          <p className="text-[12px] font-black text-gray-400 uppercase mb-1.5 tracking-widest">Metal</p>
                          <span className="text-[12px] font-black text-amber-700 uppercase tracking-tighter">{job.metalType}</span>
                        </div>
                        <div className="bg-gray-50/50 p-3 rounded-xl text-center border border-gray-100 shadow-sm">
                          <p className="text-[12px] font-black text-gray-400 uppercase mb-1.5 tracking-widest">Weight</p>
                          <span className="text-[12px] font-black text-gray-900 uppercase tracking-tighter">{job.totalWeight}g</span>
                        </div>
                        <div className="bg-gray-50/50 p-3 rounded-xl text-center border border-gray-100 shadow-sm">
                          <p className="text-[12px] font-black text-gray-400 uppercase mb-1.5 tracking-widest">Stock</p>
                          <span className="text-[12px] font-black text-blue-600 uppercase tracking-tighter">Issued</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 pt-2">
                         <div className="flex flex-wrap gap-2">
                           {job.departments.map((dept) => {
                             const isPending = (dept.issuedWeight || 0) < parseFloat(dept.plannedWeight);
                             if (!isPending) return null;
                             return (
                               <button
                                 key={dept.id}
                                 onClick={() => handleIssueGoldDirectly({ ...dept, jobId: job.jobId, jobMetalType: job.metalType })}
                                 className="flex-1 py-1.5 bg-orange-500 text-white text-[11px] font-black rounded-lg uppercase tracking-wider shadow-sm text-center"
                               >
                                 Issue {dept.dept}
                               </button>
                             );
                           })}
                         </div>
                       </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Issue Gold Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-100 animate-in fade-in slide-in-from-bottom-5 duration-300">
            {/* Minimal Header */}
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                  <ArrowRightLeft className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900 text-base uppercase tracking-tight">Issue Metal to Dept</h3>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition-all">
                <X className="w-4 h-4 text-gray-400 hover:text-gray-900" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden" autoComplete="off">
              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                {/* Step 1: Department & Job */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1.5 h-4 bg-amber-500 rounded-full" />
                    <h4 className="text-[12px] font-medium text-gray-400 uppercase tracking-widest">Allocation Targets</h4>
                  </div>

                  {/* Dept Filter Tabs in Modal */}
                  <div className="flex gap-2 mb-4 bg-gray-50 p-1 rounded-lg">
                    {["Die", "Taar", "Chain", "KDM"].map((dept) => (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setSelectedDept(dept)}
                        className={`flex-1 py-1.5 rounded-md text-[13px] font-medium uppercase tracking-widest transition-all ${selectedDept === dept ? "bg-white shadow-xs text-orange-600 border border-gray-100" : "text-gray-400 hover:text-gray-600"}`}
                      >
                        {dept}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-normal text-gray-500 uppercase px-1">Choose Job Order *</label>
                      <select
                        value={selectedJobId}
                        onChange={(e) => handleJobChange(e.target.value)}
                        required
                        className="w-full px-4 py-2.5 text-base font-normal border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 outline-none transition-all shadow-sm bg-white"
                      >
                        <option value="">Select job</option>
                        {filteredJobsForSelection.map((job) => (
                          <option key={job.jobId} value={job.jobId}>{job.orderNo} | {job.jobId}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-normal text-gray-500 uppercase px-1">Choose Department *</label>
                      <select
                        value={selectedDeptAllocationId}
                        onChange={(e) => handleDeptAllocationChange(e.target.value)}
                        required
                        disabled={!selectedJobId}
                        className="w-full px-4 py-2.5 text-base font-normal border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 outline-none bg-white transition-all shadow-sm disabled:opacity-50"
                      >
                        <option value="">Select allocation</option>
                        {selectedJob?.departments
                          .filter((d) => d.status === "Pending" && (!selectedDept || d.dept === selectedDept))
                          .map((dept) => (
                            <option key={dept.id} value={dept.id}>{dept.dept} ({dept.plannedWeight}g)</option>
                          ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Step 2: Weight Details */}
                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1.5 h-4 bg-blue-500 rounded-full" />
                    <h4 className="text-[12px] font-medium text-gray-400 uppercase tracking-widest">Weight & Calculation</h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center px-1">
                        <label className="text-[12px] font-normal text-gray-500 uppercase">Issue Weight (g) *</label>
                        {selectedDeptAllocationId && (() => {
                          const job = jobs.find(j => j.jobId === selectedJobId);
                          const dept = job?.departments.find(d => d.id === selectedDeptAllocationId);
                          if (dept) {
                            const remaining = parseFloat(dept.plannedWeight || '0') - (dept.issuedWeight || 0);
                            return <span className="text-[11px] font-bold text-orange-500 uppercase tracking-tighter">Max Bal: {remaining.toFixed(2)}g</span>;
                          }
                          return null;
                        })()}
                      </div>
                      <input
                        type="number"
                        name="goldIssued"
                        value={formData.goldIssued}
                        onChange={handleChange}
                        required
                        step="0.001"
                        placeholder="0.000"
                        className="w-full px-4 py-2.5 text-base font-normal text-blue-700 bg-blue-50/30 border border-blue-100 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none"
                      />
                    </div>

                  </div>

                  {/* Stock Info Snippet */}
                  <div className="p-3 bg-orange-50/50 rounded-xl border border-orange-100/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-3.5 h-3.5 text-orange-600" />
                      <span className="text-[13px] font-medium text-orange-700 uppercase tracking-widest">Available {formData.meltingType} Stock</span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-medium text-orange-800">
                        {(formData.meltingType === "24K" ? stockData.stock24K :
                          formData.meltingType === "22K" ? stockData.stock22K :
                            formData.meltingType === "20K" ? stockData.stock20K : stockData.stock18K).toFixed(2)}
                      </span>
                      <span className="text-[13px] font-normal text-orange-600/60 uppercase">g</span>
                    </div>
                  </div>
                </div>

                {/* Step 3: Assignment */}
                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-4 bg-indigo-500 rounded-full" />
                      <h4 className="text-[12px] font-medium text-gray-400 uppercase tracking-widest">Manager Approval</h4>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-normal text-gray-500 uppercase px-1">Select Karigar *</label>
                      <select
                        name="karigarAssigned"
                        value={formData.karigarAssigned}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-2.5 text-base font-normal border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-100 outline-none bg-white"
                      >
                        <option value="">Select Karigar</option>
                        {karigars.map(k => <option key={k} value={k}>{k}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-normal text-gray-500 uppercase px-1">Authorized By *</label>
                      <select
                        name="authorizedBy"
                        value={formData.authorizedBy}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-2.5 text-base font-normal border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-100 outline-none bg-white"
                      >
                        <option value="">Select Authorizer</option>
                        {authorizers.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-[12px] font-normal text-gray-400 uppercase tracking-widest hover:text-gray-600 transition-colors"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 text-[12px] font-medium text-white bg-orange-500 rounded-lg uppercase tracking-widest shadow-sm hover:bg-orange-600 active:scale-95 transition-all flex items-center gap-2"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  Issue Metal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};