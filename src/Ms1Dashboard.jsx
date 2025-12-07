// src/Ms1Dashboard.jsx
import { useEffect, useState } from "react";
import { callMs1 } from "./App";

const DONOR_PAGE_SIZE = 50;
const ORGAN_PAGE_SIZE = 50;
const CONSENT_PAGE_SIZE = 50;

// unwarp data：{ data: {...}, _links: {...} } -> {...}
function unwrapData(obj) {
  if (!obj) return obj;
  if (obj.data) return obj.data;
  return obj;
}

// donor list
function normalizeDonorRow(raw) {
  let d = unwrapData(raw);
  if (d.donor) d = d.donor;

  return {
    id: d.id,
    full_name: d.full_name || d.name || "",
    blood_type: d.blood_type || "",
    status: d.status || "",
    dob: d.dob || "",
    raw,
  };
}

function Ms1Dashboard({ token, roles }) {
  const isMs1Admin = roles.includes("ms1admin");
  const [tab, setTab] = useState("donors"); // donors | organs | consents

  if (!isMs1Admin) {
    return (
      <div>
        <h2>MS1 Dashboard</h2>
        <p>
          You do not have <code>ms1admin</code> role.
        </p>
      </div>
    );
  }

  // ---------- Donors ----------
  const [donors, setDonors] = useState([]);
  const [donorsLoading, setDonorsLoading] = useState(false);
  const [donorsError, setDonorsError] = useState("");
  const [donorPage, setDonorPage] = useState(0);
  const [donorsHasNext, setDonorsHasNext] = useState(false);

  const [filterName, setFilterName] = useState("");
  const [filterBloodType, setFilterBloodType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [selectedDonorRaw, setSelectedDonorRaw] = useState(null);
  const [selectedDonorEtag, setSelectedDonorEtag] = useState(null);
  const [organsForDonor, setOrgansForDonor] = useState([]);
  const [consentsForDonor, setConsentsForDonor] = useState([]);

  // donor update
  const [editDonorForm, setEditDonorForm] = useState({
    full_name: "",
    dob: "",
    blood_type: "",
    status: "",
  });
  const [updateDonorError, setUpdateDonorError] = useState("");

  // create donor
  const [creatingDonor, setCreatingDonor] = useState(false);
  const [createDonorForm, setCreateDonorForm] = useState({
    full_name: "",
    dob: "",
    blood_type: "O+",
    status: "active",
  });
  const [createDonorError, setCreateDonorError] = useState("");

  // create donor/organ
  const [creatingOrgan, setCreatingOrgan] = useState(false);
  const [createOrganError, setCreateOrganError] = useState("");
  const [createOrganForm, setCreateOrganForm] = useState({
    organ_type: "kidney",
    condition: "viable",
    retrieved_at: "",
  });

  // create donor/consent
  const [creatingConsent, setCreatingConsent] = useState(false);
  const [createConsentError, setCreateConsentError] = useState("");
  const [createConsentForm, setCreateConsentForm] = useState({
    status: "pending",
    scopeText: "",
  });

  // ---------- Organs  ----------
  const [organs, setOrgans] = useState([]);
  const [organsLoading, setOrgansLoading] = useState(false);
  const [organsError, setOrgansError] = useState("");
  const [organPage, setOrganPage] = useState(0);
  const [organsHasNext, setOrgansHasNext] = useState(false);
  const [organFilterDonorId, setOrganFilterDonorId] = useState("");
  const [organFilterType, setOrganFilterType] = useState("");
  const [selectedOrganRaw, setSelectedOrganRaw] = useState(null); // detail
  const [updateOrganCondition, setUpdateOrganCondition] = useState("");
  const [updateOrganError, setUpdateOrganError] = useState("");

  // ---------- Consents  ----------
  const [consents, setConsents] = useState([]);
  const [consentsLoading, setConsentsLoading] = useState(false);
  const [consentsError, setConsentsError] = useState("");
  const [consentPage, setConsentPage] = useState(0);
  const [consentsHasNext, setConsentsHasNext] = useState(false);
  const [consentFilterDonorId, setConsentFilterDonorId] = useState("");
  const [consentFilterStatus, setConsentFilterStatus] = useState("");
  const [selectedConsentRaw, setSelectedConsentRaw] = useState(null); // detail
  const [updateConsentStatus, setUpdateConsentStatus] = useState("pending");
  const [updateConsentSignedAt, setUpdateConsentSignedAt] = useState("");
  const [updateConsentError, setUpdateConsentError] = useState("");

  // ======== Donors ========

  const resolvePageArg = (override, current) =>
    typeof override === "number" ? Math.max(0, override) : current;

  const loadDonors = async (pageOverride) => {
    if (!token) return;
    const pageToLoad = resolvePageArg(pageOverride, donorPage);
    setDonorsLoading(true);
    setDonorsError("");

    const params = new URLSearchParams();
    if (filterName.trim()) params.append("name", filterName.trim());
    if (filterBloodType) params.append("blood_type", filterBloodType);
    if (filterStatus) params.append("status", filterStatus);
    params.append("limit", String(DONOR_PAGE_SIZE + 1));
    params.append("offset", String(pageToLoad * DONOR_PAGE_SIZE));

    const path = params.toString() ? `/donors?${params.toString()}` : "/donors";

    try {
      const { resp, data } = await callMs1(path, "GET", token);
      if (!resp.ok) {
        setDonorsError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setDonors([]);
        setDonorsHasNext(false);
        return;
      }

      let list = [];
      if (Array.isArray(data)) list = data;
      else if (data && Array.isArray(data.items)) list = data.items;
      else if (data && Array.isArray(data.results)) list = data.results;
      else list = [];

      const hasNext = list.length > DONOR_PAGE_SIZE;
      const trimmed = hasNext ? list.slice(0, DONOR_PAGE_SIZE) : list;

      setDonors(trimmed.map(normalizeDonorRow));
      setDonorsHasNext(hasNext);
      setDonorPage(pageToLoad);
    } catch (err) {
      console.error(err);
      setDonorsError(String(err));
      setDonors([]);
      setDonorsHasNext(false);
    } finally {
      setDonorsLoading(false);
    }
  };

  const selectDonor = async (donorRow) => {
    setSelectedDonorRaw(null);
    setSelectedDonorEtag(null);
    setOrgansForDonor([]);
    setConsentsForDonor([]);
    setUpdateDonorError("");
    setCreateOrganError("");
    setCreateConsentError("");

    if (!token || !donorRow?.id) return;

    // 1) detail + ETag
    try {
      const { resp, data } = await callMs1(`/donors/${donorRow.id}`, "GET", token);
      if (resp.ok) {
        setSelectedDonorRaw(data);
        const d = unwrapData(data);
        setEditDonorForm({
          full_name: d.full_name || "",
          dob: d.dob || "",
          blood_type: d.blood_type || "",
          status: d.status || "",
        });
        const etag = resp.headers.get("ETag");
        setSelectedDonorEtag(etag);
      }
    } catch (err) {
      console.error(err);
    }

    // 2) organs for donor
    try {
      const { resp, data } = await callMs1(
        `/donors/${donorRow.id}/organs`,
        "GET",
        token
      );
      if (resp.ok && Array.isArray(data)) {
        setOrgansForDonor(data.map(unwrapData));
      }
    } catch (err) {
      console.error(err);
    }

    // 3) consents for donor
    try {
      const { resp, data } = await callMs1(
        `/donors/${donorRow.id}/consents`,
        "GET",
        token
      );
      if (resp.ok && Array.isArray(data)) {
        setConsentsForDonor(data.map(unwrapData));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateDonor = async (e) => {
    e.preventDefault();
    if (!token) return;
    setCreateDonorError("");
    setCreatingDonor(true);

    try {
      const { resp, data } = await callMs1("/donors", "POST", token, createDonorForm);
      if (resp.status === 201 || resp.ok) {
        setCreateDonorForm({
          full_name: "",
          dob: "",
          blood_type: "O+",
          status: "active",
        });
        await loadDonors();
      } else {
        setCreateDonorError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateDonorError(String(err));
    } finally {
      setCreatingDonor(false);
    }
  };

  // Donor PUT = full_name / dob / blood_type / status
  const handleUpdateDonor = async () => {
    const d = unwrapData(selectedDonorRaw);
    if (!token || !d?.id) return;
    if (!selectedDonorEtag) {
      setUpdateDonorError("No ETag. Please re-select donor.");
      return;
    }

    setUpdateDonorError("");

    const body = {
      full_name: editDonorForm.full_name || d.full_name,
      dob: editDonorForm.dob || d.dob,
      blood_type: editDonorForm.blood_type || d.blood_type,
      status: editDonorForm.status || d.status,
    };

    try {
      const { resp, data } = await callMs1(
        `/donors/${d.id}`,
        "PUT",
        token,
        body,
        { "If-Match": selectedDonorEtag }
      );
      if (resp.ok) {
        setSelectedDonorRaw(data);
        const newEtag = resp.headers.get("ETag");
        setSelectedDonorEtag(newEtag || selectedDonorEtag);
        await loadDonors();
      } else if (resp.status === 412) {
        setUpdateDonorError(
          "412 Precondition Failed (ETag mismatch). Record updated elsewhere."
        );
      } else {
        setUpdateDonorError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateDonorError(String(err));
    }
  };

  const handleDeleteDonor = async () => {
    const d = unwrapData(selectedDonorRaw);
    if (!token || !d?.id) return;
    const ok = window.confirm(
      `Delete donor "${d.full_name || d.id}" ?`
    );
    if (!ok) return;
    try {
      const { resp } = await callMs1(
        `/donors/${d.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedDonorRaw(null);
        setSelectedDonorEtag(null);
        setOrgansForDonor([]);
        setConsentsForDonor([]);
        await loadDonors();
      } else {
        alert(`Delete failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete error: ${err.message}`);
    }
  };

  // create donor/organ
  const handleCreateOrganForDonor = async (e) => {
    e.preventDefault();
    const d = unwrapData(selectedDonorRaw);
    if (!token || !d?.id) return;
    setCreateOrganError("");
    setCreatingOrgan(true);

    const body = {
      organ_type: createOrganForm.organ_type,
      condition: createOrganForm.condition,
      retrieved_at: createOrganForm.retrieved_at || null,
    };

    try {
      const { resp, data } = await callMs1(
        `/donors/${d.id}/organs`,
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        // reload organs for donor
        const { resp: r2, data: d2 } = await callMs1(
          `/donors/${d.id}/organs`,
          "GET",
          token
        );
        if (r2.ok && Array.isArray(d2)) {
          setOrgansForDonor(d2.map(unwrapData));
        }
        setCreateOrganForm({
          organ_type: "kidney",
          condition: "viable",
          retrieved_at: "",
        });
      } else {
        setCreateOrganError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateOrganError(String(err));
    } finally {
      setCreatingOrgan(false);
    }
  };

  // create donor/consent
  const handleCreateConsentForDonor = async (e) => {
    e.preventDefault();
    const d = unwrapData(selectedDonorRaw);
    if (!token || !d?.id) return;
    setCreateConsentError("");
    setCreatingConsent(true);

    const scopes = createConsentForm.scopeText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const body = {
      status: createConsentForm.status,
      scope: scopes,
    };

    try {
      const { resp, data } = await callMs1(
        `/donors/${d.id}/consents`,
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        const { resp: r2, data: d2 } = await callMs1(
          `/donors/${d.id}/consents`,
          "GET",
          token
        );
        if (r2.ok && Array.isArray(d2)) {
          setConsentsForDonor(d2.map(unwrapData));
        }
        setCreateConsentForm({ status: "pending", scopeText: "" });
      } else {
        setCreateConsentError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateConsentError(String(err));
    } finally {
      setCreatingConsent(false);
    }
  };

  // ======== Organs（/organs, /organs/{id}） ========

  const loadOrgans = async (pageOverride) => {
    if (!token) return;
    const pageToLoad = resolvePageArg(pageOverride, organPage);
    setOrgansLoading(true);
    setOrgansError("");

    const params = new URLSearchParams();
    if (organFilterDonorId.trim()) params.append("donor_id", organFilterDonorId.trim());
    if (organFilterType) params.append("organ_type", organFilterType);
    params.append("limit", String(ORGAN_PAGE_SIZE + 1));
    params.append("offset", String(pageToLoad * ORGAN_PAGE_SIZE));

    const path = params.toString() ? `/organs?${params.toString()}` : "/organs";

    try {
      const { resp, data } = await callMs1(path, "GET", token);
      if (!resp.ok) {
        setOrgansError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setOrgans([]);
        setOrgansHasNext(false);
        return;
      }
      let list = [];
      if (Array.isArray(data)) list = data;
      else if (data && Array.isArray(data.items)) list = data.items;
      else if (data && Array.isArray(data.results)) list = data.results;
      const hasNext = list.length > ORGAN_PAGE_SIZE;
      const trimmed = hasNext ? list.slice(0, ORGAN_PAGE_SIZE) : list;
      setOrgans(trimmed.map(unwrapData));
      setOrgansHasNext(hasNext);
      setOrganPage(pageToLoad);
    } catch (err) {
      console.error(err);
      setOrgansError(String(err));
      setOrgans([]);
      setOrgansHasNext(false);
    } finally {
      setOrgansLoading(false);
    }
  };

  const handleSelectOrgan = async (row) => {
    setSelectedOrganRaw(null);
    setUpdateOrganError("");

    if (!token || !row?.id) return;

    try {
      const { resp, data } = await callMs1(
        `/organs/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedOrganRaw(data);
        const od = unwrapData(data);
        setUpdateOrganCondition(od.condition || "");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Organs PUT = condition
  const handleUpdateOrgan = async () => {
    const od = unwrapData(selectedOrganRaw);
    if (!token || !od?.id) return;
    if (!updateOrganCondition.trim()) {
      setUpdateOrganError("Condition cannot be empty.");
      return;
    }
    setUpdateOrganError("");

    try {
      const body = { condition: updateOrganCondition.trim() };
      const { resp, data } = await callMs1(
        `/organs/${od.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedOrganRaw(data);
        await loadOrgans();
      } else {
        setUpdateOrganError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateOrganError(String(err));
    }
  };

  const handleDeleteOrgan = async () => {
    const od = unwrapData(selectedOrganRaw);
    if (!token || !od?.id) return;
    const ok = window.confirm(`Delete organ ${od.id}?`);
    if (!ok) return;
    try {
      const { resp } = await callMs1(
        `/organs/${od.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedOrganRaw(null);
        await loadOrgans();
      } else {
        alert(`Delete organ failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete organ error: ${err.message}`);
    }
  };

  // ======== Consents（/consents, /consents/{id}） ========

  const loadConsents = async (pageOverride) => {
    if (!token) return;
    const pageToLoad = resolvePageArg(pageOverride, consentPage);
    setConsentsLoading(true);
    setConsentsError("");

    const params = new URLSearchParams();
    if (consentFilterDonorId.trim())
      params.append("donor_id", consentFilterDonorId.trim());
    if (consentFilterStatus) params.append("status", consentFilterStatus);
    params.append("limit", String(CONSENT_PAGE_SIZE + 1));
    params.append("offset", String(pageToLoad * CONSENT_PAGE_SIZE));

    const path = params.toString() ? `/consents?${params.toString()}` : "/consents";

    try {
      const { resp, data } = await callMs1(path, "GET", token);
      if (!resp.ok) {
        setConsentsError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setConsents([]);
        setConsentsHasNext(false);
        return;
      }
      let list = [];
      if (Array.isArray(data)) list = data;
      else if (data && Array.isArray(data.items)) list = data.items;
      else if (data && Array.isArray(data.results)) list = data.results;
      const hasNext = list.length > CONSENT_PAGE_SIZE;
      const trimmed = hasNext ? list.slice(0, CONSENT_PAGE_SIZE) : list;
      setConsents(trimmed.map(unwrapData));
      setConsentsHasNext(hasNext);
      setConsentPage(pageToLoad);
    } catch (err) {
      console.error(err);
      setConsentsError(String(err));
      setConsents([]);
      setConsentsHasNext(false);
    } finally {
      setConsentsLoading(false);
    }
  };

  const handleSelectConsent = async (row) => {
    setSelectedConsentRaw(null);
    setUpdateConsentError("");

    if (!token || !row?.id) return;

    try {
      const { resp, data } = await callMs1(
        `/consents/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedConsentRaw(data);
        const cd = unwrapData(data);
        setUpdateConsentStatus(cd.status || "pending");
        setUpdateConsentSignedAt(cd.signed_at || "");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Consent PUT = status, signed_at
  const handleUpdateConsent = async () => {
    const cd = unwrapData(selectedConsentRaw);
    if (!token || !cd?.id) return;
    setUpdateConsentError("");

    const body = {
      status: updateConsentStatus,
      signed_at: updateConsentSignedAt || null,
    };

    try {
      const { resp, data } = await callMs1(
        `/consents/${cd.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedConsentRaw(data);
        await loadConsents();
      } else {
        setUpdateConsentError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateConsentError(String(err));
    }
  };

  const handleDeleteConsent = async () => {
    const cd = unwrapData(selectedConsentRaw);
    if (!token || !cd?.id) return;
    const ok = window.confirm(`Delete consent ${cd.id}?`);
    if (!ok) return;
    try {
      const { resp } = await callMs1(
        `/consents/${cd.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedConsentRaw(null);
        await loadConsents();
      } else {
        alert(`Delete consent failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete consent error: ${err.message}`);
    }
  };

  // first load donors
  useEffect(() => {
    if (token) {
      setDonorPage(0);
      loadDonors(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // display
  const selectedDonor = unwrapData(selectedDonorRaw);
  const selectedOrgan = unwrapData(selectedOrganRaw);
  const selectedConsent = unwrapData(selectedConsentRaw);

  return (
    <div style={{ marginTop: 16 }}>
      <h2>MS1 Dashboard</h2>

      {/* sub Tab */}
      <div style={{ marginBottom: 12, display: "flex", gap: 8 }}>
        <button onClick={() => setTab("donors")} disabled={tab === "donors"}>
          Donors
        </button>
        <button
          onClick={() => {
            setTab("organs");
            if (organs.length === 0) loadOrgans(0);
          }}
          disabled={tab === "organs"}
        >
          Organs
        </button>
        <button
          onClick={() => {
            setTab("consents");
            if (consents.length === 0) loadConsents(0);
          }}
          disabled={tab === "consents"}
        >
          Consents
        </button>
      </div>

      {/* Donors Tab */}
      {tab === "donors" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          {/* left：Donors list + create */}
          <div>
            <h3>Donors</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                placeholder="Name contains..."
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
              />
              <select
                value={filterBloodType}
                onChange={(e) => setFilterBloodType(e.target.value)}
              >
                <option value="">Blood type (any)</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="">Status (any)</option>
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>
              <button onClick={() => loadDonors(0)} disabled={donorsLoading}>
                {donorsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {donorsError && <div style={{ color: "red", marginBottom: 8 }}>{donorsError}</div>}

            <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Name</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Blood</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Status</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>DOB</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {donors.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 8, textAlign: "center" }}>
                        No donors found.
                      </td>
                    </tr>
                  )}
                  {donors.map((d) => (
                    <tr key={d.id || d.full_name}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {d.full_name || "(no name)"}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {d.blood_type || "-"}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {d.status || "-"}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {d.dob || "-"}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => selectDonor(d)}>View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              style={{
                marginTop: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12,
              }}
            >
              <span>Page {donorPage + 1}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => loadDonors(Math.max(0, donorPage - 1))}
                  disabled={donorsLoading || donorPage === 0}
                >
                  Previous
                </button>
                <button
                  onClick={() => loadDonors(donorPage + 1)}
                  disabled={donorsLoading || !donorsHasNext}
                >
                  Next
                </button>
              </div>
            </div>

            {/* Create Donor */}
            <div style={{ marginTop: 16 }}>
              <h4>Create Donor</h4>
              <form
                onSubmit={handleCreateDonor}
                style={{ display: "grid", gap: 8, maxWidth: 320, fontSize: 14 }}
              >
                <label>
                  Full Name:
                  <input
                    value={createDonorForm.full_name}
                    onChange={(e) =>
                      setCreateDonorForm((f) => ({ ...f, full_name: e.target.value }))
                    }
                    required
                  />
                </label>
                <label>
                  DOB (YYYY-MM-DD):
                  <input
                    value={createDonorForm.dob}
                    onChange={(e) =>
                      setCreateDonorForm((f) => ({ ...f, dob: e.target.value }))
                    }
                    placeholder="1990-05-10"
                    required
                  />
                </label>
                <label>
                  Blood Type:
                  <select
                    value={createDonorForm.blood_type}
                    onChange={(e) =>
                      setCreateDonorForm((f) => ({ ...f, blood_type: e.target.value }))
                    }
                  >
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status:
                  <select
                    value={createDonorForm.status}
                    onChange={(e) =>
                      setCreateDonorForm((f) => ({ ...f, status: e.target.value }))
                    }
                  >
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>
                </label>
                <button type="submit" disabled={creatingDonor}>
                  {creatingDonor ? "Creating..." : "Create"}
                </button>
                {createDonorError && <div style={{ color: "red" }}>{createDonorError}</div>}
              </form>
            </div>
          </div>

          {/* right：Donor Detail + organs/consents */}
          <div>
            <h3>Donor Detail</h3>
            {!selectedDonor ? (
              <p>Select a donor from the table.</p>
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
                  {/* show original JSON */}
                  {JSON.stringify(selectedDonorRaw, null, 2)}
                </pre>
                <div style={{ fontSize: 12, margin: "4px 0 8px" }}>
                  ETag: {selectedDonorEtag || "(none)"}
                </div>

                <div style={{ marginBottom: 16 }}>
                  <h4>
                    Update Donor (Fields: full_name, dob, blood_type, status)
                  </h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    current value: 
                    <code>
                      {selectedDonor.full_name} / {selectedDonor.dob} /{" "}
                      {selectedDonor.blood_type} / {selectedDonor.status}
                    </code>
                  </div>
                  <div style={{ display: "grid", gap: 6, fontSize: 13, marginBottom: 6 }}>
                    <label>
                      Full Name:
                      <input
                        value={editDonorForm.full_name}
                        onChange={(e) =>
                          setEditDonorForm((f) => ({
                            ...f,
                            full_name: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      DOB (YYYY-MM-DD):
                      <input
                        value={editDonorForm.dob}
                        onChange={(e) =>
                          setEditDonorForm((f) => ({
                            ...f,
                            dob: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Blood Type:
                      <select
                        value={editDonorForm.blood_type}
                        onChange={(e) =>
                          setEditDonorForm((f) => ({
                            ...f,
                            blood_type: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bt) => (
                          <option key={bt} value={bt}>
                            {bt}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status:
                      <select
                        value={editDonorForm.status}
                        onChange={(e) =>
                          setEditDonorForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="">(keep current)</option>
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                      </select>
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleUpdateDonor}>Update Donor</button>
                    <button
                      onClick={handleDeleteDonor}
                      style={{ color: "red" }}
                    >
                      Delete Donor
                    </button>
                  </div>
                  {updateDonorError && (
                    <div style={{ color: "red" }}>{updateDonorError}</div>
                  )}
                </div>

                {/* Organs for donor */}
                <div style={{ marginBottom: 16 }}>
                  <h4>Organs for Donor</h4>
                  {organsForDonor.length === 0 ? (
                    <p style={{ fontSize: 14 }}>No organs found.</p>
                  ) : (
                    <div
                      style={{
                        maxHeight: 120,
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
                              Condition
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Retrieved
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {organsForDonor.map((o) => (
                            <tr key={o.id}>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {o.organ_type}
                              </td>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {o.condition}
                              </td>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {o.retrieved_at}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Create organ for donor */}
                  <form
                    onSubmit={handleCreateOrganForDonor}
                    style={{
                      marginTop: 8,
                      display: "grid",
                      gap: 6,
                      fontSize: 13,
                    }}
                  >
                    <div>Create Organ for this Donor:</div>
                    <label>
                      Organ Type:
                      <select
                        value={createOrganForm.organ_type}
                        onChange={(e) =>
                          setCreateOrganForm((f) => ({
                            ...f,
                            organ_type: e.target.value,
                          }))
                        }
                      >
                        <option value="heart">heart</option>
                        <option value="liver">liver</option>
                        <option value="kidney">kidney</option>
                        <option value="lung">lung</option>
                        <option value="pancreas">pancreas</option>
                        <option value="intestine">intestine</option>
                      </select>
                    </label>
                    <label>
                      Condition:
                      <input
                        value={createOrganForm.condition}
                        onChange={(e) =>
                          setCreateOrganForm((f) => ({
                            ...f,
                            condition: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Retrieved At (ISO):
                      <input
                        value={createOrganForm.retrieved_at}
                        onChange={(e) =>
                          setCreateOrganForm((f) => ({
                            ...f,
                            retrieved_at: e.target.value,
                          }))
                        }
                        placeholder="2025-02-01T14:05:00Z"
                      />
                    </label>
                    <button type="submit" disabled={creatingOrgan}>
                      {creatingOrgan ? "Creating..." : "Create Organ"}
                    </button>
                    {createOrganError && (
                      <div style={{ color: "red" }}>{createOrganError}</div>
                    )}
                  </form>
                </div>

                {/* Consents for donor */}
                <div>
                  <h4>Consents for Donor</h4>
                  {consentsForDonor.length === 0 ? (
                    <p style={{ fontSize: 14 }}>No consents found.</p>
                  ) : (
                    <div
                      style={{
                        maxHeight: 120,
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
                              Status
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Scope
                            </th>
                            <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>
                              Signed At
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {consentsForDonor.map((c) => (
                            <tr key={c.id}>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {c.status}
                              </td>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {Array.isArray(c.scope) ? c.scope.join(", ") : ""}
                              </td>
                              <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                                {c.signed_at || "-"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Create consent */}
                  <form
                    onSubmit={handleCreateConsentForDonor}
                    style={{
                      marginTop: 8,
                      display: "grid",
                      gap: 6,
                      fontSize: 13,
                    }}
                  >
                    <div>Create Consent for this Donor:</div>
                    <label>
                      Status:
                      <select
                        value={createConsentForm.status}
                        onChange={(e) =>
                          setCreateConsentForm((f) => ({
                            ...f,
                            status: e.target.value,
                          }))
                        }
                      >
                        <option value="pending">pending</option>
                        <option value="granted">granted</option>
                        <option value="revoked">revoked</option>
                      </select>
                    </label>
                    <label>
                      Scope (comma separated):
                      <input
                        value={createConsentForm.scopeText}
                        onChange={(e) =>
                          setCreateConsentForm((f) => ({
                            ...f,
                            scopeText: e.target.value,
                          }))
                        }
                        placeholder="kidney,liver"
                      />
                    </label>
                    <button type="submit" disabled={creatingConsent}>
                      {creatingConsent ? "Creating..." : "Create Consent"}
                    </button>
                    {createConsentError && (
                      <div style={{ color: "red" }}>{createConsentError}</div>
                    )}
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Organs Tab */}
      {tab === "organs" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          <div>
            <h3>Organs</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                placeholder="Donor ID"
                value={organFilterDonorId}
                onChange={(e) => setOrganFilterDonorId(e.target.value)}
              />
              <select
                value={organFilterType}
                onChange={(e) => setOrganFilterType(e.target.value)}
              >
                <option value="">Type (any)</option>
                <option value="heart">heart</option>
                <option value="liver">liver</option>
                <option value="kidney">kidney</option>
                <option value="lung">lung</option>
                <option value="pancreas">pancreas</option>
                <option value="intestine">intestine</option>
              </select>
              <button onClick={() => loadOrgans(0)} disabled={organsLoading}>
                {organsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {organsError && <div style={{ color: "red", marginBottom: 8 }}>{organsError}</div>}

            <div style={{ maxHeight: 280, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>ID</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Donor</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Type</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Condition</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {organs.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 8, textAlign: "center" }}>
                        No organs found.
                      </td>
                    </tr>
                  )}
                  {organs.map((o) => (
                    <tr key={o.id}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>{o.id}</td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {o.donor_id}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {o.organ_type}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {o.condition}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => handleSelectOrgan(o)}>View / Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              style={{
                marginTop: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12,
              }}
            >
              <span>Page {organPage + 1}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => loadOrgans(Math.max(0, organPage - 1))}
                  disabled={organsLoading || organPage === 0}
                >
                  Previous
                </button>
                <button
                  onClick={() => loadOrgans(organPage + 1)}
                  disabled={organsLoading || !organsHasNext}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <div>
            <h3>Organ Detail</h3>
            {!selectedOrgan ? (
              <p>Select an organ from the table.</p>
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
                  {JSON.stringify(selectedOrganRaw, null, 2)}
                </pre>
                <div style={{ marginTop: 8 }}>
                  <h4>Update Organ (Fields: condition)</h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    current condition: <code>{selectedOrgan.condition}</code>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginBottom: 4 }}>
                    <input
                      value={updateOrganCondition}
                      onChange={(e) => setUpdateOrganCondition(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button onClick={handleUpdateOrgan}>Update</button>
                    <button
                      onClick={handleDeleteOrgan}
                      style={{ color: "red" }}
                    >
                      Delete
                    </button>
                  </div>
                  {updateOrganError && (
                    <div style={{ color: "red" }}>{updateOrganError}</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Consents Tab */}
      {tab === "consents" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.6fr",
            gap: 24,
          }}
        >
          <div>
            <h3>Consents</h3>
            <div style={{ marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                placeholder="Donor ID"
                value={consentFilterDonorId}
                onChange={(e) => setConsentFilterDonorId(e.target.value)}
              />
              <select
                value={consentFilterStatus}
                onChange={(e) => setConsentFilterStatus(e.target.value)}
              >
                <option value="">Status (any)</option>
                <option value="pending">pending</option>
                <option value="granted">granted</option>
                <option value="revoked">revoked</option>
              </select>
              <button onClick={() => loadConsents(0)} disabled={consentsLoading}>
                {consentsLoading ? "Loading..." : "Refresh"}
              </button>
            </div>
            {consentsError && (
              <div style={{ color: "red", marginBottom: 8 }}>{consentsError}</div>
            )}

            <div style={{ maxHeight: 280, overflow: "auto", border: "1px solid #ddd" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead style={{ position: "sticky", top: 0, background: "#f5f5f5" }}>
                  <tr>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>ID</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Donor</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Status</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Scope</th>
                    <th style={{ borderBottom: "1px solid #ddd", padding: 4 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {consents.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: 8, textAlign: "center" }}>
                        No consents found.
                      </td>
                    </tr>
                  )}
                  {consents.map((c) => (
                    <tr key={c.id}>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>{c.id}</td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {c.donor_id}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {c.status}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        {Array.isArray(c.scope) ? c.scope.join(", ") : ""}
                      </td>
                      <td style={{ borderBottom: "1px solid #eee", padding: 4 }}>
                        <button onClick={() => handleSelectConsent(c)}>
                          View / Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              style={{
                marginTop: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12,
              }}
            >
              <span>Page {consentPage + 1}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => loadConsents(Math.max(0, consentPage - 1))}
                  disabled={consentsLoading || consentPage === 0}
                >
                  Previous
                </button>
                <button
                  onClick={() => loadConsents(consentPage + 1)}
                  disabled={consentsLoading || !consentsHasNext}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <div>
            <h3>Consent Detail</h3>
            {!selectedConsent ? (
              <p>Select a consent from the table.</p>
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
                  {JSON.stringify(selectedConsentRaw, null, 2)}
                </pre>
                <div style={{ marginTop: 8 }}>
                  <h4>Update Consent (Fields: status, signed_at)</h4>
                  <div style={{ fontSize: 12, marginBottom: 4 }}>
                    current status: <code>{selectedConsent.status}</code>, signed_at:{" "}
                    <code>{selectedConsent.signed_at || "null"}</code>
                  </div>
                  <div style={{ display: "grid", gap: 6, marginBottom: 6, fontSize: 13 }}>
                    <label>
                      Status:
                      <select
                        value={updateConsentStatus}
                        onChange={(e) => setUpdateConsentStatus(e.target.value)}
                      >
                        <option value="pending">pending</option>
                        <option value="granted">granted</option>
                        <option value="revoked">revoked</option>
                      </select>
                    </label>
                    <label>
                      Signed At (ISO):
                      <input
                        value={updateConsentSignedAt}
                        onChange={(e) =>
                          setUpdateConsentSignedAt(e.target.value)
                        }
                        placeholder="2025-02-10T09:15:00Z or null"
                      />
                    </label>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={handleUpdateConsent}>Update</button>
                    <button
                      onClick={handleDeleteConsent}
                      style={{ color: "red" }}
                    >
                      Delete
                    </button>
                  </div>
                  {updateConsentError && (
                    <div style={{ color: "red" }}>{updateConsentError}</div>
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

export default Ms1Dashboard;
