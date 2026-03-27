import { useState, useMemo } from "react";
import {
  Plus,
  Trash2,
  CheckCircle,
  Search,
  X,
  FileText,
  Settings,
  Briefcase,
  User,
  Target,
  Layers,
  Clock,
  ArrowRight,
  Filter,
  AlertTriangle,
  AlertCircle
} from "lucide-react";
import {
  useApp,
  type DepartmentAllocation,
  type Job,
} from "../context/AppContext";

export const JobCreation = () => {
  const { stockData, updateStock, addJob, jobs } = useApp();

  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStage, setFilterStage] = useState("");

  const [formData, setFormData] = useState({
    orderNo: "",
    designCode: "",
    customer: "",
    totalWeight: "",
    metalType: "22K",
    karigarName: "",
    category: "",
  });

  const [departments, setDepartments] = useState<
    DepartmentAllocation[]
  >([
    {
      id: "1",
      dept: "Die",
      plannedWeight: "",
      allowedWastage: "0.5",
      status: "Pending",
    },
  ]);

  const [jobId, setJobId] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [showAllocationModal, setShowAllocationModal] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));

    // If totalWeight is changed, automatically update the planned weight of the first department
    if (name === "totalWeight" && departments.length === 1) {
      setDepartments(prevDepts => [
        { ...prevDepts[0], plannedWeight: value }
      ]);
    }
  };

  const handleDepartmentChange = (
    id: string,
    field: string,
    value: string,
  ) => {
    // Validate planned weight doesn't exceed total weight
    if (field === "plannedWeight" && formData.totalWeight) {
      const totalWeight = parseFloat(formData.totalWeight);
      const currentPlannedWeight = parseFloat(value) || 0;

      // Calculate total planned weight for other departments
      const otherDeptsTotalWeight = departments
        .filter(dept => dept.id !== id)
        .reduce((sum, dept) => sum + (parseFloat(dept.plannedWeight) || 0), 0);

      const newTotalPlannedWeight = otherDeptsTotalWeight + currentPlannedWeight;

      if (newTotalPlannedWeight > totalWeight) {
        alert(
          `⚠️ Warning: Total Planned Weight (${newTotalPlannedWeight.toFixed(2)}g) cannot exceed Total Weight (${totalWeight.toFixed(2)}g)!\n\nRemaining available weight: ${(totalWeight - otherDeptsTotalWeight).toFixed(2)}g`
        );
        return; // Don't update the field
      }
    }

    if (field === "dept") {
      const isStockDept = ["Taar", "Chain", "KDM"].includes(value);
      const isOrderDept = value === "Die";

      if (isStockDept) {
        setFormData(prev => ({
          ...prev,
          orderNo: "STOCK-BASED",
          customer: "Internal Stock"
        }));
        // Pre-fill planned weight and reset wastage for stock
        setDepartments(prev => prev.map(d =>
          d.id === id ? { ...d, plannedWeight: formData.totalWeight, allowedWastage: "0" } : d
        ));
      } else if (isOrderDept) {
        setFormData(prev => ({
          ...prev,
          orderNo: prev.orderNo === "STOCK-BASED" ? "" : prev.orderNo,
          customer: prev.customer === "Internal Stock" ? "" : prev.customer
        }));
      }
    }

    setDepartments(
      departments.map((dept) =>
        dept.id === id ? { ...dept, [field]: value } : dept,
      ),
    );
  };

  const addDepartment = () => {
    setDepartments([
      ...departments,
      {
        id: Date.now().toString(),
        dept: "",
        plannedWeight: "",
        allowedWastage: "",
        status: "Pending",
      },
    ]);
  };

  const removeDepartment = (id: string) => {
    if (departments.length > 1) {
      setDepartments(
        departments.filter((dept) => dept.id !== id),
      );
    }
  };

  const generateJobId = () => {
    const newJobId = `JOB-${Date.now()}`;
    setJobId(newJobId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const totalAllocated = departments.reduce(
      (sum, dept) =>
        sum + (parseFloat(dept.plannedWeight) || 0),
      0,
    );

    // Generate readable Serial No
    const serialCount = jobs.length + 1;
    const serialNo = `JN-${String(serialCount).padStart(3, '0')}`;
    const now = new Date();

    const isStockPlan = departments.some(d => ["Taar", "Chain", "KDM"].includes(d.dept));

    const newJob: Job = {
      jobId: `JOB-${Date.now()}`,
      orderNo: isStockPlan ? "STOCK-BASED" : formData.orderNo,
      designCode: isStockPlan && !formData.designCode ? "REPLENISHMENT" : formData.designCode,
      customer: isStockPlan ? "Internal Stock" : formData.customer,
      karigarName: formData.karigarName,
      category: formData.category,
      totalWeight: formData.totalWeight,
      metalType: formData.metalType,
      departments: departments,
      stage: "Created",
      createdAt: now,
      updatedAt: now,
    };

    addJob(newJob);

    setShowSuccess(true);
    setShowModal(false);

    setTimeout(() => {
      setShowSuccess(false);
      setFormData({
        orderNo: "",
        designCode: "",
        customer: "",
        totalWeight: "",
        metalType: "22K",
        karigarName: "",
        category: "",
      });
      setDepartments([
        {
          id: "1",
          dept: "Die",
          plannedWeight: "",
          allowedWastage: "0.5",
          status: "Pending",
        },
      ]);
      setJobId("");
    }, 2000);
  };

  // ─── Calculate Low Stock Alerts for KDM, TAAR, CHAIN ───────────────────────
  const lowStockAlerts = useMemo(() => {
    const deptNames = ["Taar", "Chain", "KDM"];
    const alerts: { dept: string; available: number }[] = [];

    deptNames.forEach((deptName) => {
      const completedDepts = jobs.flatMap((job) =>
        job.departments.filter(
          (d) => d.dept === deptName && d.status === "Completed"
        )
      );

      const issuedDepts = jobs.flatMap((job) =>
        job.departments.filter(
          (d) => d.dept === deptName && d.status === "Issued"
        )
      );

      const returnedWeight = completedDepts.reduce((sum, d) => sum + (d.returnedWeight || 0), 0);
      const issuedWeight = issuedDepts.reduce((sum, d) => sum + (d.issuedWeight || 0), 0);
      const available = returnedWeight - issuedWeight;

      if (available < 100) {
        alerts.push({ dept: deptName, available });
      }
    });

    return alerts;
  }, [jobs]);

  const handleLowStockAction = (deptName: string) => {
    setFormData({
      ...formData,
      orderNo: "STOCK-BASED",
      customer: "Internal Stock",
      designCode: "",
      totalWeight: "100" // Default for low stock alert
    });
    setDepartments([
      {
        id: "1",
        dept: deptName,
        plannedWeight: "100",
        allowedWastage: "0",
        status: "Pending",
      },
    ]);
    setShowModal(true);
  };

  const handleNewProductionPlan = () => {
    setFormData({
      orderNo: "",
      designCode: "",
      customer: "",
      totalWeight: "",
      metalType: "22K",
      karigarName: "",
      category: "",
    });
    setDepartments([
      {
        id: "1",
        dept: "Die",
        plannedWeight: "",
        allowedWastage: "0.5",
        status: "Pending",
      },
    ]);
    setShowModal(true);
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      const q = search.toLowerCase();
      const matchSearch = !q || job.orderNo.toLowerCase().includes(q) || job.customer.toLowerCase().includes(q) || job.jobId.toLowerCase().includes(q);
      const matchStage = !filterStage || job.stage === filterStage;
      return matchSearch && matchStage;
    });
  }, [jobs, search, filterStage]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", { month: 'long', day: '2-digit', year: 'numeric' });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  };

  const totalPlannedWeight = departments.reduce(
    (sum, dept) => sum + (parseFloat(dept.plannedWeight) || 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-57px-28px-2rem)] md:h-[calc(100vh-57px-28px-3rem)]">
      {/* Low Stock Alerts */}
      {lowStockAlerts.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {lowStockAlerts.map(alert => (
            <div key={alert.dept} className="flex-1 min-w-[300px] flex items-center justify-between bg-white border-2 border-red-100 rounded-2xl p-4 shadow-sm animate-pulse-subtle">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Low Stock: {alert.dept}</h4>
                  <p className="text-xs text-red-600 font-semibold">Available: {alert.available.toFixed(3)}g (Threshold: 100g)</p>
                </div>
              </div>
              <button
                onClick={() => handleLowStockAction(alert.dept)}
                className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-[12px] font-bold rounded-lg transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Plan Stock
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Success Overlay */}
      {showSuccess && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
          <div className="relative flex flex-col items-center gap-3 bg-white/90 backdrop-blur-md border border-green-100 rounded-2xl shadow-2xl px-10 py-8 animate-in fade-in zoom-in duration-300">
            <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
            <p className="text-base font-bold text-gray-900">Production Plan Created Successfully!</p>
            <p className="text-base text-gray-500">Order successfully moved to production.</p>
          </div>
        </div>
      )}

      {/* Main Table Interface */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col flex-1 min-h-0">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-gray-50/60 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 shrink-0">
            <Briefcase className="w-4 h-4 text-amber-600" />
            <h3 className="font-bold text-gray-900 text-base whitespace-nowrap">Production Planning</h3>
            {jobs.length > 0 && (
              <span className="text-[12px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
                {jobs.length}
              </span>
            )}
          </div>

          <div className="w-px h-5 bg-gray-200 shrink-0 mx-1" />

          {/* Search */}
          <div className="relative shrink-0 w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search order, customer or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-400 outline-none bg-white font-medium"
            />
          </div>

          {/* Stage Filter */}
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="shrink-0 text-[13px] border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 outline-none w-32 font-medium"
          >
            <option value="">All Stages</option>
            <option value="Created">Created</option>
            <option value="Issued">Issued</option>
            <option value="In Progress">In Progress</option>
            <option value="Returned">Returned</option>
            <option value="Completed">Completed</option>
          </select>

          <button
            onClick={handleNewProductionPlan}
            className="ml-auto shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-600 text-white rounded-lg text-[13px] font-bold shadow shadow-amber-400/30 hover:shadow-lg transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Production Plan</span>
          </button>
        </div>

        {/* Table Content */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <table className="w-full text-base table-fixed min-w-[1000px]">
            <colgroup>
              <col className="w-32" /> {/* Timestamp */}
              <col className="w-36" /> {/* Order No */}
              <col className="w-40" /> {/* Customer */}
              <col className="w-28" /> {/* Design Code */}
              <col className="w-28" /> {/* Total Weight */}
              <col className="w-24" /> {/* Melting */}
              <col className="w-28" /> {/* Depts */}
              <col className="w-28" /> {/* Status */}
            </colgroup>
            <thead className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
              <tr>
                {[
                  "Timestamp",
                  "Order Details",
                  "Customer",
                  "Design Code",
                  "Total Weight",
                  "Melting",
                  "Allocations",
                  "Stage"
                ].map((h) => (
                  <th key={h} className="px-4 py-3 text-center text-[12px] font-bold text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-2 opacity-40">
                      <Briefcase className="w-10 h-10" />
                      <p className="text-base font-medium text-gray-500">No job orders found</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => (
                  <tr key={job.jobId} className="hover:bg-amber-50/40 transition-all duration-200 group">
                    <td className="px-4 py-4 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[13px] text-gray-800">{formatDate(job.createdAt)}</span>
                        <span className="text-[12px] text-gray-400 group-hover:text-amber-600 transition-colors uppercase">{formatTime(job.createdAt)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex flex-col items-center">
                        <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-900 text-[12px] rounded-lg border border-gray-200 shadow-sm">{job.orderNo}</span>
                        <span className="text-[13px] text-gray-400 mt-1 font-mono uppercase tracking-tighter">{job.jobId}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <User className="w-3 h-3 text-gray-400" />
                        <span className="text-gray-900 text-[13px] truncate max-w-[120px]">{job.customer || "N/A"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="text-base font-medium text-gray-600">{job.designCode || "—"}</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <span className="text-gray-900 text-base">{job.totalWeight}</span>
                        <span className="text-[12px] text-gray-400">g</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 bg-blue-50 text-blue-700 text-[12px] rounded-full border border-blue-100">{job.metalType}</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        onClick={() => {
                          setSelectedJob(job);
                          setShowAllocationModal(true);
                        }}
                        className="flex items-center justify-center gap-1.5 bg-amber-50/50 rounded-lg py-1.5 px-3 border border-amber-100/50 w-fit mx-auto hover:bg-amber-100/80 transition-all cursor-pointer group/alloc shadow-sm"
                      >
                        <Layers className="w-3.5 h-3.5 text-amber-500 group-hover/alloc:scale-110 transition-transform" />
                        <span className="text-amber-700 text-[12px] font-bold uppercase tracking-tight truncate max-w-[120px]">
                          {job.departments.length > 0
                            ? job.departments.map((d) => d.dept).join(", ")
                            : "No Depts"}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className={`inline-flex items-center px-2.5 py-1 text-[12px] rounded-full ${job.stage === 'Completed' ? 'bg-green-100 text-green-700 border border-green-200' :
                        job.stage === 'Created' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                          'bg-amber-100 text-amber-700 border border-amber-200'
                        }`}>
                        {job.stage}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Job Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-100 transition-all">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-2.5 border-b border-gray-100 bg-white shrink-0 z-20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-gradient-to-br from-amber-500 to-yellow-600 rounded-xl flex items-center justify-center shadow">
                  <Plus className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-[15px]">Create Production Planning</h3>
                  <p className="text-[12px] text-gray-500">Allocate orders to production departments</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body & Footer Wrapper */}
            <form onSubmit={handleSubmit} className="flex flex-col" autoComplete="off">
              {/* Content Area - No Scroll */}
              <div className="p-4 space-y-2.5">

                {/* Basic Details Section */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-amber-500" />
                    <h4 className="text-[11px] font-bold text-gray-700 uppercase tracking-widest">Job Details</h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-2.5 gap-y-2">
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Order No *</label>
                      <input
                        type="text"
                        name="orderNo"
                        value={formData.orderNo}
                        onChange={handleChange}
                        required
                        disabled={departments.some(d => ["Taar", "Chain", "KDM"].includes(d.dept))}
                        placeholder={departments.some(d => ["Taar", "Chain", "KDM"].includes(d.dept)) ? "STOCK-BASED" : "ORD-XXXX"}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-medium shadow-sm transition-all disabled:bg-gray-100 disabled:text-gray-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Melting Type *</label>
                      <select
                        name="metalType"
                        value={formData.metalType}
                        onChange={handleChange}
                        required
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white font-medium shadow-sm transition-all"
                      >
                        <option value="22K">22K (91.80% purity)</option>
                        <option value="20K">20K (83.50% purity)</option>
                        <option value="18K">18K (75.20% purity)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Category</label>
                      <select
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white font-medium shadow-sm transition-all"
                      >
                        <option value="">Select Category</option>
                        <option value="Ring">Ring</option>
                        <option value="Chain">Chain</option>
                        <option value="Bangles">Bangles</option>
                        <option value="Necklace">Necklace</option>
                        <option value="Earrings">Earrings</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Design Code</label>
                      <input
                        type="text"
                        name="designCode"
                        value={formData.designCode}
                        onChange={handleChange}
                        placeholder="DES-XXXX"
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-medium shadow-sm transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Karigar Name</label>
                      <input
                        type="text"
                        name="karigarName"
                        value={formData.karigarName}
                        onChange={handleChange}
                        placeholder="Karigar Name"
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-medium shadow-sm transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Total Weight (g) *</label>
                      <input
                        type="number"
                        name="totalWeight"
                        value={formData.totalWeight}
                        onChange={handleChange}
                        required
                        step="0.001"
                        placeholder="0.000"
                        className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-medium shadow-sm transition-all"
                      />
                    </div>
                    {!departments.some(d => ["Taar", "Chain", "KDM"].includes(d.dept)) && (
                      <div className="col-span-1 lg:col-span-3">
                        <label className="block text-[12px] font-semibold text-gray-600 mb-0.5 px-1">Customer</label>
                        <input
                          type="text"
                          name="customer"
                          value={formData.customer}
                          onChange={handleChange}
                          placeholder="Customer name"
                          className="w-full px-2.5 py-1.5 text-[13px] border border-gray-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-medium shadow-sm transition-all"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Department Allocation Section */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-amber-500" />
                    <h4 className="text-[11px] font-bold text-gray-700 uppercase tracking-widest">Allocation</h4>
                  </div>

                  <div className="space-y-2">
                    {departments.map((dept, index) => (
                      <div
                        key={dept.id}
                        className="p-2.5 bg-gray-50/50 rounded-xl border border-gray-200 relative group transition-all"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1 px-0.5 tracking-tight">Dept *</label>
                            <select
                              value={dept.dept}
                              onChange={(e) => handleDepartmentChange(dept.id, "dept", e.target.value)}
                              required
                              disabled={dept.dept !== ""}
                              className="w-full px-2.5 py-1.5 text-[13px] border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none bg-white font-bold disabled:bg-gray-50 disabled:text-gray-900 appearance-none shadow-sm"
                            >
                              <option value="">Select</option>
                              {/* If any row is already Die, only Allow Die. If any row is Stock Dept, only allow Stock Depts */}
                              {(!departments.some(d => d.id !== dept.id && ["Taar", "Chain", "KDM"].includes(d.dept))) && (
                                <option value="Die">Die</option>
                              )}
                              {(!departments.some(d => d.id !== dept.id && d.dept === "Die")) && (
                                <>
                                  <option value="Taar">Taar</option>
                                  <option value="Chain">Chain</option>
                                  <option value="KDM">KDM</option>
                                </>
                              )}
                              {!departments.some(d => d.dept !== "" && d.dept !== "Direct Karigar") && (
                                <option value="Direct Karigar">Direct Karigar</option>
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1 px-0.5 tracking-tight">Planned (g) *</label>
                            <input
                              type="number"
                              value={dept.plannedWeight}
                              onChange={(e) => handleDepartmentChange(dept.id, "plannedWeight", e.target.value)}
                              required
                              step="0.001"
                              placeholder="0.000"
                              className="w-full px-2.5 py-1.5 text-[13px] border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none font-bold shadow-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-500 uppercase mb-1 px-0.5 tracking-tight">Wastage % *</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={dept.allowedWastage}
                                onChange={(e) => handleDepartmentChange(dept.id, "allowedWastage", e.target.value)}
                                required
                                step="0.1"
                                placeholder="0.0"
                                className="w-full px-2.5 py-1.5 text-[13px] border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none font-bold shadow-sm"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Summary Section */}
                <div className="bg-amber-600 rounded-xl p-4 text-white shadow-lg overflow-hidden relative group">
                  <div className="absolute right-0 top-0 opacity-10 scale-150 rotate-12 transition-transform duration-700 group-hover:rotate-45">
                    <Target className="w-16 h-16" />
                  </div>
                  <div className="flex items-center justify-between relative z-10">
                    <div>
                      <p className="text-[10px] opacity-70 font-bold uppercase tracking-widest mb-0.5">Total Allocation</p>
                      <h4 className="text-lg font-black">{totalPlannedWeight.toFixed(3)}<span className="text-[12px] ml-1 opacity-70">g</span></h4>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] opacity-70 font-bold uppercase tracking-widest mb-0.5">Total Weight</p>
                      <div className="flex items-center gap-2 justify-end">
                        <span className={`text-[13px] font-black px-2 py-0.5 rounded-full ${Math.abs(totalPlannedWeight - parseFloat(formData.totalWeight || '0')) < 0.001 ? 'bg-white/20' : 'bg-red-500/30 border border-red-500/50'}`}>
                          {formData.totalWeight || '0.000'}g
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons - Fixed at Bottom */}
              <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 flex gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-1.5 px-4 border border-gray-300 text-gray-700 rounded-lg text-[13px] font-bold hover:bg-white hover:shadow-sm active:scale-[0.98] transition-all"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-1.5 px-4 bg-gradient-to-r from-amber-500 to-yellow-600 text-white rounded-lg text-[13px] font-bold shadow-lg shadow-amber-500/30 hover:shadow-amber-500/40 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  Save Production Planning
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocation Details Modal */}
      {showAllocationModal && selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowAllocationModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                  <Layers className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Allocation Details</h3>
                  <p className="text-[12px] text-gray-500 font-bold uppercase tracking-tight">Order: {selectedJob.orderNo} | ID: {selectedJob.jobId}</p>
                </div>
              </div>
              <button
                onClick={() => setShowAllocationModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 bg-gray-50/30">
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
                <table className="w-full text-base">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase">Department</th>
                      <th className="px-4 py-3 text-right font-bold text-gray-500 uppercase">Planned Wt</th>
                      <th className="px-4 py-3 text-right font-bold text-gray-500 uppercase">Wastage %</th>
                      <th className="px-4 py-3 text-center font-bold text-gray-500 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 font-medium text-gray-700">
                    {selectedJob.departments.map((dept, idx) => (
                      <tr key={dept.id || idx} className="hover:bg-amber-50/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${dept.status === 'Completed' ? 'bg-green-500' :
                              dept.status === 'Issued' ? 'bg-blue-500' : 'bg-amber-400'
                              }`} />
                            <span className="font-extrabold">{dept.dept}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-gray-900">{parseFloat(dept.plannedWeight).toFixed(3)}g</td>
                        <td className="px-4 py-3 text-right text-gray-500 font-bold">{dept.allowedWastage}%</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[13px] font-black uppercase ${dept.status === 'Completed' ? 'bg-green-100 text-green-700' :
                            dept.status === 'Issued' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                            }`}>
                            {dept.status || 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-amber-50/50 border-t border-amber-100">
                    <tr>
                      <td className="px-4 py-3 font-black text-amber-900 uppercase italic">Total Allocated</td>
                      <td className="px-4 py-3 text-right font-black text-amber-900 font-mono">
                        {selectedJob.departments.reduce((sum, d) => sum + (parseFloat(d.plannedWeight) || 0), 0).toFixed(3)}g
                      </td>
                      <td colSpan={2} className="px-4 py-3"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-gray-100 flex justify-end shrink-0">
              <button
                onClick={() => setShowAllocationModal(false)}
                className="px-6 py-2 bg-gray-900 text-white rounded-xl text-base font-bold hover:bg-gray-800 transition-all shadow-lg shadow-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};