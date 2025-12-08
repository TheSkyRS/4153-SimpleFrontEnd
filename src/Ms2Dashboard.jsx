// src/Ms2Dashboard.jsx
import { useEffect, useState } from "react";
import { callMs2 } from "./App";

function Ms2Dashboard({ token, roles }) {
  const isMs2Admin = roles.includes("ms2admin");
  const [tab, setTab] = useState("recipients"); // recipients | hospitals | needs

  if (!isMs2Admin) {
    return (
      <div style={{ marginTop: 16 }}>
        <h2>MS2 Dashboard</h2>
        <p>
          You do not have <code>ms2admin</code> role.
        </p>
      </div>
    );
  }

  // =====================
  // Common helpers
  // =====================

  const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const organTypes = ["heart", "liver", "kidney", "lung", "pancreas", "intestine"];
  const commonStatuses = ["active", "inactive"];
  const needStatuses = ["waiting", "matched", "removed"];

  // =====================
  // Hospitals state
  // =====================

  const [hospitals, setHospitals] = useState([]);
  const [hospitalsLoading, setHospitalsLoading] = useState(false);
  const [hospitalsError, setHospitalsError] = useState("");

  const [hospitalFilterCity, setHospitalFilterCity] = useState("");
  const [hospitalFilterState, setHospitalFilterState] = useState("");
  const [hospitalFilterStatus, setHospitalFilterStatus] = useState("");

  const [selectedHospital, setSelectedHospital] = useState(null);
  const [editHospitalForm, setEditHospitalForm] = useState({
    name: "",
    city: "",
    state: "",
    phone: "",
    status: "",
  });
  const [updateHospitalError, setUpdateHospitalError] = useState("");

  const [createHospitalForm, setCreateHospitalForm] = useState({
    name: "",
    city: "",
    state: "",
    phone: "",
    status: "active",
  });
  const [creatingHospital, setCreatingHospital] = useState(false);
  const [createHospitalError, setCreateHospitalError] = useState("");

  // =====================
  // Recipients state
  // =====================

  const [recipients, setRecipients] = useState([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [recipientsError, setRecipientsError] = useState("");

  const [recipientFilterBlood, setRecipientFilterBlood] = useState("");
  const [recipientFilterStatus, setRecipientFilterStatus] = useState("");
  const [recipientFilterHospitalId, setRecipientFilterHospitalId] = useState("");

  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [selectedRecipientHospital, setSelectedRecipientHospital] = useState(null);
  const [selectedRecipientNeeds, setSelectedRecipientNeeds] = useState([]);

  const [editRecipientForm, setEditRecipientForm] = useState({
    full_name: "",
    dob: "",
    blood_type: "",
    status: "",
    primary_hospital_id: "",
  });
  const [updateRecipientError, setUpdateRecipientError] = useState("");

  const [createRecipientForm, setCreateRecipientForm] = useState({
    full_name: "",
    dob: "",
    blood_type: "O+",
    status: "active",
    primary_hospital_id: "",
  });
  const [creatingRecipient, setCreatingRecipient] = useState(false);
  const [createRecipientError, setCreateRecipientError] = useState("");

  const [createNeedForRecipientForm, setCreateNeedForRecipientForm] = useState({
    organ_type: "kidney",
    urgency: 3,
    blood_type: "O+",
    status: "waiting",
  });
  const [creatingNeedForRecipient, setCreatingNeedForRecipient] = useState(false);
  const [createNeedForRecipientError, setCreateNeedForRecipientError] = useState("");

  // =====================
  // Needs state (global)
  // =====================

  const [needs, setNeeds] = useState([]);
  const [needsLoading, setNeedsLoading] = useState(false);
  const [needsError, setNeedsError] = useState("");

  const [needFilterOrganType, setNeedFilterOrganType] = useState("");
  const [needFilterStatus, setNeedFilterStatus] = useState("");
  const [needFilterRecipientId, setNeedFilterRecipientId] = useState("");

  const [selectedNeed, setSelectedNeed] = useState(null);
  const [editNeedForm, setEditNeedForm] = useState({
    organ_type: "",
    urgency: "",
    blood_type: "",
    status: "",
  });
  const [updateNeedError, setUpdateNeedError] = useState("");

  const [createNeedForm, setCreateNeedForm] = useState({
    organ_type: "kidney",
    urgency: 3,
    blood_type: "O+",
    status: "waiting",
    recipient_id: "",
  });
  const [creatingNeed, setCreatingNeed] = useState(false);
  const [createNeedError, setCreateNeedError] = useState("");

  // =====================
  // Hospitals logic
  // =====================

  const loadHospitals = async () => {
    if (!token) return;
    setHospitalsLoading(true);
    setHospitalsError("");

    const params = new URLSearchParams();
    if (hospitalFilterCity.trim()) params.append("city", hospitalFilterCity.trim());
    if (hospitalFilterState.trim()) params.append("state", hospitalFilterState.trim());
    if (hospitalFilterStatus) params.append("status", hospitalFilterStatus);
    params.append("limit", "50");

    const path = params.toString() ? `/hospitals?${params.toString()}` : "/hospitals";

    try {
      const { resp, data } = await callMs2(path, "GET", token);
      if (!resp.ok) {
        setHospitalsError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setHospitals([]);
        return;
      }
      setHospitals(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setHospitalsError(String(err));
      setHospitals([]);
    } finally {
      setHospitalsLoading(false);
    }
  };

  const selectHospital = async (row) => {
    setSelectedHospital(null);
    setUpdateHospitalError("");
    if (!token || !row?.id) return;

    try {
      const { resp, data } = await callMs2(`/hospitals/${row.id}`, "GET", token);
      if (resp.ok) {
        setSelectedHospital(data);
        setEditHospitalForm({
          name: data.name || "",
          city: data.city || "",
          state: data.state || "",
          phone: data.phone || "",
          status: data.status || "",
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateHospital = async (e) => {
    e.preventDefault();
    if (!token) return;
    setCreatingHospital(true);
    setCreateHospitalError("");

    try {
      const { resp, data } = await callMs2(
        "/hospitals",
        "POST",
        token,
        createHospitalForm
      );
      if (resp.status === 201 || resp.ok) {
        setCreateHospitalForm({
          name: "",
          city: "",
          state: "",
          phone: "",
          status: "active",
        });
        await loadHospitals();
      } else {
        setCreateHospitalError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateHospitalError(String(err));
    } finally {
      setCreatingHospital(false);
    }
  };

  // partial update: only send fields that have values in the form
  const handleUpdateHospital = async () => {
    if (!token || !selectedHospital?.id) return;
    setUpdateHospitalError("");

    const body = {};
    if (editHospitalForm.name) body.name = editHospitalForm.name;
    if (editHospitalForm.city) body.city = editHospitalForm.city;
    if (editHospitalForm.state) body.state = editHospitalForm.state;
    if (editHospitalForm.phone) body.phone = editHospitalForm.phone;
    if (editHospitalForm.status) body.status = editHospitalForm.status;

    try {
      const { resp, data } = await callMs2(
        `/hospitals/${selectedHospital.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedHospital(data);
        await loadHospitals();
      } else {
        setUpdateHospitalError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateHospitalError(String(err));
    }
  };

  const handleDeleteHospital = async () => {
    if (!token || !selectedHospital?.id) return;
    const confirm = window.confirm(
      `Delete hospital "${selectedHospital.name}"?`
    );
    if (!confirm) return;

    try {
      const { resp } = await callMs2(
        `/hospitals/${selectedHospital.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedHospital(null);
        await loadHospitals();
      } else {
        alert(`Delete failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete error: ${err.message}`);
    }
  };

  // =====================
  // Recipients logic
  // =====================

  const loadRecipients = async () => {
    if (!token) return;
    setRecipientsLoading(true);
    setRecipientsError("");

    const params = new URLSearchParams();
    if (recipientFilterBlood) params.append("blood_type", recipientFilterBlood);
    if (recipientFilterStatus) params.append("status", recipientFilterStatus);
    if (recipientFilterHospitalId.trim()) {
      params.append("hospital_id", recipientFilterHospitalId.trim());
    }
    params.append("limit", "50");

    const path = params.toString() ? `/recipients?${params.toString()}` : "/recipients";

    try {
      const { resp, data } = await callMs2(path, "GET", token);
      if (!resp.ok) {
        setRecipientsError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setRecipients([]);
        return;
      }
      setRecipients(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setRecipientsError(String(err));
      setRecipients([]);
    } finally {
      setRecipientsLoading(false);
    }
  };

  const selectRecipient = async (row) => {
    setSelectedRecipient(null);
    setSelectedRecipientHospital(null);
    setSelectedRecipientNeeds([]);
    setUpdateRecipientError("");
    setCreateNeedForRecipientError("");

    if (!token || !row?.id) return;

    // detail
    try {
      const { resp, data } = await callMs2(
        `/recipients/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedRecipient(data);
        setEditRecipientForm({
          full_name: data.full_name || "",
          dob: data.dob || "",
          blood_type: data.blood_type || "",
          status: data.status || "",
          primary_hospital_id: data.primary_hospital_id || "",
        });
      }
    } catch (err) {
      console.error(err);
    }

    // associated hospital via primary_hospital_id
    if (row.primary_hospital_id) {
      try {
        const { resp, data: hospital } = await callMs2(
          `/hospitals/${row.primary_hospital_id}`,
          "GET",
          token
        );
        if (resp.ok) {
          setSelectedRecipientHospital(hospital);
        } else {
          setSelectedRecipientHospital(null);
        }
      } catch (err) {
        console.warn("Failed to fetch recipient hospital", err);
        setSelectedRecipientHospital(null);
      }
    } else {
      setSelectedRecipientHospital(null);
    }

    // needs for this recipient
    try {
      const { resp, data } = await callMs2(
        `/recipients/${row.id}/needs?limit=200`,
        "GET",
        token
      );
      if (resp.ok && Array.isArray(data)) {
        setSelectedRecipientNeeds(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateRecipient = async (e) => {
    e.preventDefault();
    if (!token) return;
    setCreatingRecipient(true);
    setCreateRecipientError("");

    // build body, omit empty primary_hospital_id
    const body = {
      full_name: createRecipientForm.full_name,
      dob: createRecipientForm.dob,
      blood_type: createRecipientForm.blood_type,
      status: createRecipientForm.status,
    };

    if (createRecipientForm.primary_hospital_id.trim()) {
      body.primary_hospital_id = createRecipientForm.primary_hospital_id.trim();
    }

    try {
      const { resp, data } = await callMs2(
        "/recipients",
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        setCreateRecipientForm({
          full_name: "",
          dob: "",
          blood_type: "O+",
          status: "active",
          primary_hospital_id: "",
        });
        await loadRecipients();
      } else {
        setCreateRecipientError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateRecipientError(String(err));
    } finally {
      setCreatingRecipient(false);
    }
  };

  // partial update: only send fields with values
  const handleUpdateRecipient = async () => {
    if (!token || !selectedRecipient?.id) return;
    setUpdateRecipientError("");

    const body = {};
    if (editRecipientForm.full_name) body.full_name = editRecipientForm.full_name;
    if (editRecipientForm.dob) body.dob = editRecipientForm.dob;
    if (editRecipientForm.blood_type) body.blood_type = editRecipientForm.blood_type;
    if (editRecipientForm.status) body.status = editRecipientForm.status;
    if (editRecipientForm.primary_hospital_id) {
      body.primary_hospital_id = editRecipientForm.primary_hospital_id;
    }

    try {
      const { resp, data } = await callMs2(
        `/recipients/${selectedRecipient.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedRecipient(data);
        await loadRecipients();
      } else {
        setUpdateRecipientError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateRecipientError(String(err));
    }
  };

  const handleDeleteRecipient = async () => {
    if (!token || !selectedRecipient?.id) return;
    const confirm = window.confirm(
      `Delete recipient "${selectedRecipient.full_name}"?`
    );
    if (!confirm) return;

    try {
      const { resp } = await callMs2(
        `/recipients/${selectedRecipient.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedRecipient(null);
        setSelectedRecipientHospital(null);
        setSelectedRecipientNeeds([]);
        await loadRecipients();
      } else {
        alert(`Delete failed (maybe has needs / FK constraint): ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete error: ${err.message}`);
    }
  };

  const handleCreateNeedForRecipient = async (e) => {
    e.preventDefault();
    if (!token || !selectedRecipient?.id) return;
    setCreateNeedForRecipientError("");
    setCreatingNeedForRecipient(true);

    const body = {
      organ_type: createNeedForRecipientForm.organ_type,
      urgency: Number(createNeedForRecipientForm.urgency),
      blood_type: createNeedForRecipientForm.blood_type,
      status: createNeedForRecipientForm.status,
    };

    try {
      const { resp, data } = await callMs2(
        `/recipients/${selectedRecipient.id}/needs`,
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        const { resp: r2, data: d2 } = await callMs2(
          `/recipients/${selectedRecipient.id}/needs?limit=200`,
          "GET",
          token
        );
        if (r2.ok && Array.isArray(d2)) {
          setSelectedRecipientNeeds(d2);
        }
        setCreateNeedForRecipientForm({
          organ_type: "kidney",
          urgency: 3,
          blood_type: selectedRecipient.blood_type || "O+",
          status: "waiting",
        });
      } else {
        setCreateNeedForRecipientError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateNeedForRecipientError(String(err));
    } finally {
      setCreatingNeedForRecipient(false);
    }
  };

  // =====================
  // Needs logic (global)
  // =====================

  const loadNeeds = async () => {
    if (!token) return;
    setNeedsLoading(true);
    setNeedsError("");

    const params = new URLSearchParams();
    if (needFilterOrganType) params.append("organ_type", needFilterOrganType);
    if (needFilterStatus) params.append("status", needFilterStatus);
    if (needFilterRecipientId.trim()) {
      params.append("recipient_id", needFilterRecipientId.trim());
    }
    params.append("limit", "50");

    const path = params.toString() ? `/needs?${params.toString()}` : "/needs";

    try {
      const { resp, data } = await callMs2(path, "GET", token);
      if (!resp.ok) {
        setNeedsError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setNeeds([]);
        return;
      }
      setNeeds(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setNeedsError(String(err));
      setNeeds([]);
    } finally {
      setNeedsLoading(false);
    }
  };

  const selectNeed = async (row) => {
    setSelectedNeed(null);
    setUpdateNeedError("");
    if (!token || !row?.id) return;

    try {
      const { resp, data } = await callMs2(
        `/needs/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedNeed(data);
        setEditNeedForm({
          organ_type: data.organ_type || "",
          urgency: data.urgency != null ? String(data.urgency) : "",
          blood_type: data.blood_type || "",
          status: data.status || "",
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateNeed = async (e) => {
    e.preventDefault();
    if (!token) return;
    setCreatingNeed(true);
    setCreateNeedError("");

    const body = {
      organ_type: createNeedForm.organ_type,
      urgency: Number(createNeedForm.urgency),
      blood_type: createNeedForm.blood_type,
      status: createNeedForm.status,
    };

    try {
      // README says POST /needs exists
      const { resp, data } = await callMs2(
        "/needs",
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        setCreateNeedForm({
          organ_type: "kidney",
          urgency: 3,
          blood_type: "O+",
          status: "waiting",
          recipient_id: "",
        });
        await loadNeeds();
      } else {
        setCreateNeedError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateNeedError(String(err));
    } finally {
      setCreatingNeed(false);
    }
  };

  // partial update for need: organ_type, urgency, blood_type, status
  const handleUpdateNeed = async () => {
    if (!token || !selectedNeed?.id) return;
    setUpdateNeedError("");

    const body = {};
    if (editNeedForm.organ_type) body.organ_type = editNeedForm.organ_type;
    if (editNeedForm.urgency) body.urgency = Number(editNeedForm.urgency);
    if (editNeedForm.blood_type) body.blood_type = editNeedForm.blood_type;
    if (editNeedForm.status) body.status = editNeedForm.status;

    try {
      const { resp, data } = await callMs2(
        `/needs/${selectedNeed.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedNeed(data);
        await loadNeeds();
      } else {
        setUpdateNeedError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateNeedError(String(err));
    }
  };

  const handleDeleteNeed = async () => {
    if (!token || !selectedNeed?.id) return;
    const confirm = window.confirm(`Delete need ${selectedNeed.id}?`);
    if (!confirm) return;

    try {
      const { resp } = await callMs2(
        `/needs/${selectedNeed.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedNeed(null);
        await loadNeeds();
      } else {
        alert(`Delete need failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete need error: ${err.message}`);
    }
  };

  // =====================
  // Initial loads
  // =====================

  useEffect(() => {
    if (token) {
      loadRecipients();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // =====================
  // Render
  // =====================

  return (
    <div style={{ marginTop: 16 }}>
      <h2>MS2 Dashboard</h2>

      {/* Tabs: Recipients / Hospitals / Needs */}
      <div style={{ marginBottom: 12, display: "flex", gap: 8 }}>
        <button
          onClick={() => setTab("recipients")}
          disabled={tab === "recipients"}
        >
          Recipients
        </button>
        <button
          onClick={() => {
            setTab("hospitals");
            if (hospitals.length === 0) loadHospitals();
          }}
          disabled={tab === "hospitals"}
        >
          Hospitals
        </button>
        <button
          onClick={() => {
            setTab("needs");
            if (needs.length === 0) loadNeeds();
          }}
          disabled={tab === "needs"}
        >
          Needs
        </button>
      </div>

      {/* ================= Recipients Tab ================= */}
      {tab === "recipients" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          {/* Left: recipients list + create */}
          <div>
            <h3>Recipients</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select
                value={recipientFilterBlood}
                onChange={(e) => setRecipientFilterBlood(e.target.value)}
              >
                <option value="">Blood (any)</option>
                {bloodTypes.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
              <select
                value={recipientFilterStatus}
                onChange={(e) => setRecipientFilterStatus(e.target.value)}
              >
                <option value="">Status (any)</option>
                {commonStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                placeholder="Hospital ID"
                value={recipientFilterHospitalId}
                onChange={(e) => setRecipientFilterHospitalId(e.target.value)}
              />
              <button onClick={loadRecipients} disabled={recipientsLoading}>
                {recipientsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {recipientsError && (
              <div style={{ color: "red", marginBottom: 8 }}>{recipientsError}</div>
            )}

            <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Name</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Blood</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Status</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Hospital</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recipients.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 8, textAlign: "center" }}>
                        No recipients found.
                      </td>
                    </tr>
                  )}
                  {recipients.map((r) => (
                    <tr key={r.id}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {r.full_name}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {r.blood_type}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {r.status}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {r.primary_hospital_id || "-"}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => selectRecipient(r)}>View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Create recipient */}
            <div style={{ marginTop: 16 }}>
              <h4>Create Recipient</h4>
              <form
                onSubmit={handleCreateRecipient}
                style={{ display: "grid", gap: 8, maxWidth: 360, fontSize: 14 }}
              >
                <label>
                  Full Name:
                  <input
                    value={createRecipientForm.full_name}
                    onChange={(e) =>
                      setCreateRecipientForm((f) => ({
                        ...f,
                        full_name: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  DOB (YYYY-MM-DD):
                  <input
                    value={createRecipientForm.dob}
                    onChange={(e) =>
                      setCreateRecipientForm((f) => ({
                        ...f,
                        dob: e.target.value,
                      }))
                    }
                    placeholder="1990-05-20"
                    required
                  />
                </label>
                <label>
                  Blood Type:
                  <select
                    value={createRecipientForm.blood_type}
                    onChange={(e) =>
                      setCreateRecipientForm((f) => ({
                        ...f,
                        blood_type: e.target.value,
                      }))
                    }
                  >
                    {bloodTypes.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status:
                  <select
                    value={createRecipientForm.status}
                    onChange={(e) =>
                      setCreateRecipientForm((f) => ({
                        ...f,
                        status: e.target.value,
                      }))
                    }
                  >
                    {commonStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Primary Hospital ID (optional):
                  <input
                    value={createRecipientForm.primary_hospital_id}
                    onChange={(e) =>
                      setCreateRecipientForm((f) => ({
                        ...f,
                        primary_hospital_id: e.target.value,
                      }))
                    }
                    placeholder="UUID"
                  />
                </label>
                <button type="submit" disabled={creatingRecipient}>
                  {creatingRecipient ? "Creating..." : "Create"}
                </button>
                {createRecipientError && (
                  <div style={{ color: "red" }}>{createRecipientError}</div>
                )}
              </form>
            </div>
          </div>

          {/* Right: recipient detail + hospital + needs subresource */}
          <div>
            <h3>Recipient Detail</h3>
            {!selectedRecipient ? (
              <p>Select a recipient from the table.</p>
            ) : (
              <>
                <pre
                  style={{
                    background: "#f5f5f5",
                    padding: 8,
                    maxHeight: 160,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {JSON.stringify(selectedRecipient, null, 2)}
                </pre>

                {/* Associated hospital */}
                <div style={{ marginTop: 8, marginBottom: 12 }}>
                  <h4>Primary Hospital</h4>
                  {selectedRecipientHospital ? (
                    <pre
                      style={{
                        background: "#f5f5f5",
                        padding: 6,
                        maxHeight: 100,
                        overflow: "auto",
                        fontSize: 12,
                      }}
                    >
                      {JSON.stringify(selectedRecipientHospital, null, 2)}
                    </pre>
                  ) : (
                    <p style={{ fontSize: 13 }}>
                      No associated hospital loaded (or endpoint not implemented).
                    </p>
                  )}
                </div>

                {/* Update recipient */}
                <div style={{ marginBottom: 16 }}>
                  <h4>
                    Update Recipient (partial)
                  </h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    Any field left empty will keep its current value.
                  </div>
                  <div style={{ display: "grid", gap: 6, fontSize: 13, marginBottom: 6 }}>
                    <label>
                      Full Name:
                      <input
                        value={editRecipientForm.full_name}
                        onChange={(e) =>
                          setEditRecipientForm((f) => ({
                            ...f,
                            full_name: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      DOB (YYYY-MM-DD):
                      <input
                        value={editRecipientForm.dob}
                        onChange={(e) =>
                          setEditRecipientForm((f) => ({
                            ...f,
                            dob: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Blood Type:
                      <select
                        value={editRecipientForm.blood_type}
                        onChange={(e) =>
                          setEditRecipientForm((f) => ({
                            ...f,
                            blood_type: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {bloodTypes.map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status:
                      <select
                        value={editRecipientForm.status}
                        onChange={(e) =>
                          setEditRecipientForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {commonStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Primary Hospital ID:
                      <input
                        value={editRecipientForm.primary_hospital_id}
                        onChange={(e) =>
                          setEditRecipientForm((f) => ({
                            ...f,
                            primary_hospital_id: e.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleUpdateRecipient}>Update</button>
                    <button
                      onClick={handleDeleteRecipient}
                      style={{ color: "red" }}
                    >
                      Delete
                    </button>
                  </div>
                  {updateRecipientError && (
                    <div style={{ color: "red" }}>{updateRecipientError}</div>
                  )}
                </div>

                {/* Needs for this recipient */}
                <div>
                  <h4>Needs for Recipient</h4>
                  {selectedRecipientNeeds.length === 0 ? (
                    <p style={{ fontSize: 14 }}>No needs found.</p>
                  ) : (
                    <div
                      style={{
                        maxHeight: 140,
                        overflow: "auto",
                        border: "1px solid #ddd",
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 13,
                        }}
                      >
                        <thead>
                          <tr>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Organ
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Urgency
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Blood
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecipientNeeds.map((n) => (
                            <tr key={n.id}>
                              <td
                                style={{ borderBottom: "1px solid #eee", padding: 4 }}
                              >
                                {n.organ_type}
                              </td>
                              <td
                                style={{ borderBottom: "1px solid #eee", padding: 4 }}
                              >
                                {n.urgency}
                              </td>
                              <td
                                style={{ borderBottom: "1px solid #eee", padding: 4 }}
                              >
                                {n.blood_type}
                              </td>
                              <td
                                style={{ borderBottom: "1px solid #eee", padding: 4 }}
                              >
                                {n.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Create need for this recipient */}
                  <form
                    onSubmit={handleCreateNeedForRecipient}
                    style={{
                      marginTop: 8,
                      display: "grid",
                      gap: 6,
                      fontSize: 13,
                    }}
                  >
                    <div>Create Need for this Recipient:</div>
                    <label>
                      Organ Type:
                      <select
                        value={createNeedForRecipientForm.organ_type}
                        onChange={(e) =>
                          setCreateNeedForRecipientForm((f) => ({
                            ...f,
                            organ_type: e.target.value,
                          }))
                        }
                      >
                        {organTypes.map((ot) => (
                          <option key={ot} value={ot}>
                            {ot}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Urgency (1–5):
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={createNeedForRecipientForm.urgency}
                        onChange={(e) =>
                          setCreateNeedForRecipientForm((f) => ({
                            ...f,
                            urgency: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Blood Type:
                      <select
                        value={createNeedForRecipientForm.blood_type}
                        onChange={(e) =>
                          setCreateNeedForRecipientForm((f) => ({
                            ...f,
                            blood_type: e.target.value,
                          }))
                        }
                      >
                        {bloodTypes.map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status:
                      <select
                        value={createNeedForRecipientForm.status}
                        onChange={(e) =>
                          setCreateNeedForRecipientForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        {needStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="submit" disabled={creatingNeedForRecipient}>
                      {creatingNeedForRecipient ? "Creating..." : "Create Need"}
                    </button>
                    {createNeedForRecipientError && (
                      <div style={{ color: "red" }}>
                        {createNeedForRecipientError}
                      </div>
                    )}
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= Hospitals Tab ================= */}
      {tab === "hospitals" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          {/* Left: hospitals list + create */}
          <div>
            <h3>Hospitals</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                placeholder="City"
                value={hospitalFilterCity}
                onChange={(e) => setHospitalFilterCity(e.target.value)}
              />
              <input
                placeholder="State"
                value={hospitalFilterState}
                onChange={(e) => setHospitalFilterState(e.target.value)}
              />
              <select
                value={hospitalFilterStatus}
                onChange={(e) => setHospitalFilterStatus(e.target.value)}
              >
                <option value="">Status (any)</option>
                {commonStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button onClick={loadHospitals} disabled={hospitalsLoading}>
                {hospitalsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {hospitalsError && (
              <div style={{ color: "red", marginBottom: 8 }}>{hospitalsError}</div>
            )}

            <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Name</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>City</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>State</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Phone</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Status</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {hospitals.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: 8, textAlign: "center" }}>
                        No hospitals found.
                      </td>
                    </tr>
                  )}
                  {hospitals.map((h) => (
                    <tr key={h.id}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {h.name}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {h.city}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {h.state}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {h.phone}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {h.status}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => selectHospital(h)}>View / Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Create hospital */}
            <div style={{ marginTop: 16 }}>
              <h4>Create Hospital</h4>
              <form
                onSubmit={handleCreateHospital}
                style={{ display: "grid", gap: 8, maxWidth: 360, fontSize: 14 }}
              >
                <label>
                  Name:
                  <input
                    value={createHospitalForm.name}
                    onChange={(e) =>
                      setCreateHospitalForm((f) => ({ ...f, name: e.target.value }))
                    }
                    required
                  />
                </label>
                <label>
                  City:
                  <input
                    value={createHospitalForm.city}
                    onChange={(e) =>
                      setCreateHospitalForm((f) => ({ ...f, city: e.target.value }))
                    }
                    required
                  />
                </label>
                <label>
                  State:
                  <input
                    value={createHospitalForm.state}
                    onChange={(e) =>
                      setCreateHospitalForm((f) => ({ ...f, state: e.target.value }))
                    }
                    placeholder="NY"
                    required
                  />
                </label>
                <label>
                  Phone:
                  <input
                    value={createHospitalForm.phone}
                    onChange={(e) =>
                      setCreateHospitalForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    placeholder="+1-212-555-0101"
                    required
                  />
                </label>
                <label>
                  Status:
                  <select
                    value={createHospitalForm.status}
                    onChange={(e) =>
                      setCreateHospitalForm((f) => ({ ...f, status: e.target.value }))
                    }
                  >
                    {commonStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" disabled={creatingHospital}>
                  {creatingHospital ? "Creating..." : "Create"}
                </button>
                {createHospitalError && (
                  <div style={{ color: "red" }}>{createHospitalError}</div>
                )}
              </form>
            </div>
          </div>

          {/* Right: hospital detail */}
          <div>
            <h3>Hospital Detail</h3>
            {!selectedHospital ? (
              <p>Select a hospital from the table.</p>
            ) : (
              <>
                <pre
                  style={{
                    background: "#f5f5f5",
                    padding: 8,
                    maxHeight: 180,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {JSON.stringify(selectedHospital, null, 2)}
                </pre>

                <div style={{ marginTop: 8 }}>
                  <h4>Update Hospital (partial)</h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    Any field left empty will keep its current value.
                  </div>
                  <div style={{ display: "grid", gap: 6, fontSize: 13, marginBottom: 6 }}>
                    <label>
                      Name:
                      <input
                        value={editHospitalForm.name}
                        onChange={(e) =>
                          setEditHospitalForm((f) => ({
                            ...f,
                            name: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      City:
                      <input
                        value={editHospitalForm.city}
                        onChange={(e) =>
                          setEditHospitalForm((f) => ({
                            ...f,
                            city: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      State:
                      <input
                        value={editHospitalForm.state}
                        onChange={(e) =>
                          setEditHospitalForm((f) => ({
                            ...f,
                            state: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Phone:
                      <input
                        value={editHospitalForm.phone}
                        onChange={(e) =>
                          setEditHospitalForm((f) => ({
                            ...f,
                            phone: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Status:
                      <select
                        value={editHospitalForm.status}
                        onChange={(e) =>
                          setEditHospitalForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {commonStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleUpdateHospital}>Update</button>
                    <button
                      onClick={handleDeleteHospital}
                      style={{ color: "red" }}
                    >
                      Delete
                    </button>
                  </div>
                  {updateHospitalError && (
                    <div style={{ color: "red" }}>{updateHospitalError}</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= Needs Tab ================= */}
      {tab === "needs" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          {/* Left: needs list + create */}
          <div>
            <h3>Needs</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select
                value={needFilterOrganType}
                onChange={(e) => setNeedFilterOrganType(e.target.value)}
              >
                <option value="">Organ (any)</option>
                {organTypes.map((ot) => (
                  <option key={ot} value={ot}>
                    {ot}
                  </option>
                ))}
              </select>
              <select
                value={needFilterStatus}
                onChange={(e) => setNeedFilterStatus(e.target.value)}
              >
                <option value="">Status (any)</option>
                {needStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                placeholder="Recipient ID"
                value={needFilterRecipientId}
                onChange={(e) => setNeedFilterRecipientId(e.target.value)}
              />
              <button onClick={loadNeeds} disabled={needsLoading}>
                {needsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {needsError && (
              <div style={{ color: "red", marginBottom: 8 }}>{needsError}</div>
            )}

            <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>ID</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Recipient</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Organ</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Urgency</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Blood</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Status</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ padding: 8, textAlign: "center" }}>
                        No needs found.
                      </td>
                    </tr>
                  )}
                  {needs.map((n) => (
                    <tr key={n.id}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>{n.id}</td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {n.recipient_id}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {n.organ_type}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {n.urgency}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {n.blood_type}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {n.status}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => selectNeed(n)}>View / Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Create need (standalone) */}
            <div style={{ marginTop: 16 }}>
              <h4>Create Need</h4>
              <form
                onSubmit={handleCreateNeed}
                style={{ display: "grid", gap: 8, maxWidth: 360, fontSize: 14 }}
              >
                <label>
                  Organ Type:
                  <select
                    value={createNeedForm.organ_type}
                    onChange={(e) =>
                      setCreateNeedForm((f) => ({
                        ...f,
                        organ_type: e.target.value,
                      }))
                    }
                  >
                    {organTypes.map((ot) => (
                      <option key={ot} value={ot}>
                        {ot}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Urgency (1–5):
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={createNeedForm.urgency}
                    onChange={(e) =>
                      setCreateNeedForm((f) => ({
                        ...f,
                        urgency: e.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Blood Type:
                  <select
                    value={createNeedForm.blood_type}
                    onChange={(e) =>
                      setCreateNeedForm((f) => ({
                        ...f,
                        blood_type: e.target.value,
                      }))
                    }
                  >
                    {bloodTypes.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status:
                  <select
                    value={createNeedForm.status}
                    onChange={(e) =>
                      setCreateNeedForm((f) => ({
                        ...f,
                        status: e.target.value,
                      }))
                    }
                  >
                    {needStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" disabled={creatingNeed}>
                  {creatingNeed ? "Creating..." : "Create"}
                </button>
                {createNeedError && (
                  <div style={{ color: "red" }}>{createNeedError}</div>
                )}
              </form>
            </div>
          </div>

          {/* Right: need detail */}
          <div>
            <h3>Need Detail</h3>
            {!selectedNeed ? (
              <p>Select a need from the table.</p>
            ) : (
              <>
                <pre
                  style={{
                    background: "#f5f5f5",
                    padding: 8,
                    maxHeight: 200,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {JSON.stringify(selectedNeed, null, 2)}
                </pre>
                <div style={{ marginTop: 8 }}>
                  <h4>Update Need (partial)</h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    Editable fields: organ_type, urgency, blood_type, status.
                  </div>
                  <div style={{ display: "grid", gap: 6, fontSize: 13, marginBottom: 6 }}>
                    <label>
                      Organ Type:
                      <select
                        value={editNeedForm.organ_type}
                        onChange={(e) =>
                          setEditNeedForm((f) => ({
                            ...f,
                            organ_type: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {organTypes.map((ot) => (
                          <option key={ot} value={ot}>
                            {ot}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Urgency (1–5):
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={editNeedForm.urgency}
                        onChange={(e) =>
                          setEditNeedForm((f) => ({
                            ...f,
                            urgency: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Blood Type:
                      <select
                        value={editNeedForm.blood_type}
                        onChange={(e) =>
                          setEditNeedForm((f) => ({
                            ...f,
                            blood_type: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {bloodTypes.map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status:
                      <select
                        value={editNeedForm.status}
                        onChange={(e) =>
                          setEditNeedForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {needStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleUpdateNeed}>Update</button>
                    <button
                      onClick={handleDeleteNeed}
                      style={{ color: "red" }}
                    >
                      Delete
                    </button>
                  </div>
                  {updateNeedError && (
                    <div style={{ color: "red" }}>{updateNeedError}</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Ms2Dashboard;
