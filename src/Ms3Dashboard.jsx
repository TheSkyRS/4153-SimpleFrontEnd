// src/Ms3Dashboard.jsx
import { useEffect, useState } from "react";
import { callMs3 } from "./App";

function Ms3Dashboard({ token, roles }) {
  const isMs3Admin = Array.isArray(roles) && roles.includes("ms3admin");
  const [tab, setTab] = useState("run"); // "run" | "matches" | "offers"

  if (!token) {
    return (
      <div style={{ marginTop: 16 }}>
        <h2>MS3 Dashboard</h2>
        <p>Please log in first.</p>
      </div>
    );
  }

  if (!isMs3Admin) {
    return (
      <div style={{ marginTop: 16 }}>
        <h2>MS3 Dashboard</h2>
        <p>
          You do not have <code>ms3admin</code> role.
        </p>
      </div>
    );
  }

  // ===== Run matching state =====
  const [isMatching, setIsMatching] = useState(false);
  const [matchRunResult, setMatchRunResult] = useState(null);
  const [matchRunError, setMatchRunError] = useState("");

  const handleRunMatching = async () => {
    setIsMatching(true);
    setMatchRunError("");
    setMatchRunResult(null);

    try {
      // POST /match/do-match with empty body
      const { resp, data } = await callMs3(
        "/match/do-match",
        "POST",
        token,
        {}
      );
      if (!resp.ok) {
        setMatchRunError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      } else {
        setMatchRunResult(data);
      }
    } catch (err) {
      console.error(err);
      setMatchRunError(String(err));
    } finally {
      setIsMatching(false);
    }
  };

  // ===== Matches state =====
  const [matches, setMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState("");
  const [matchesLimit, setMatchesLimit] = useState(25);
  const [matchesOffset, setMatchesOffset] = useState(0);

  const [selectedMatch, setSelectedMatch] = useState(null);
  const [fullMatch, setFullMatch] = useState(null);
  const [fullMatchError, setFullMatchError] = useState("");

  const [createMatchForm, setCreateMatchForm] = useState({
    donorId: "",
    organId: "",
    recipientId: "",
    donorBloodType: "",
    recipientBloodType: "",
    organType: "",
    score: 1,
    status: "matched",
  });
  const [createMatchError, setCreateMatchError] = useState("");
  const [creatingMatch, setCreatingMatch] = useState(false);

  const [editMatchForm, setEditMatchForm] = useState({
    donorId: "",
    organId: "",
    recipientId: "",
    donorBloodType: "",
    recipientBloodType: "",
    organType: "",
    score: "",
    status: "",
  });
  const [updateMatchError, setUpdateMatchError] = useState("");

  const loadMatches = async () => {
    setMatchesLoading(true);
    setMatchesError("");

    const limitVal = Number(matchesLimit) || 25;
    const offsetVal = Number(matchesOffset) || 0;
    const path = `/matches?limit=${limitVal}&offset=${offsetVal}`;

    try {
      const { resp, data } = await callMs3(path, "GET", token);
      if (!resp.ok) {
        setMatchesError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setMatches([]);
        return;
      }
      setMatches(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setMatchesError(String(err));
      setMatches([]);
    } finally {
      setMatchesLoading(false);
    }
  };

  const selectMatch = async (row) => {
    if (!row?.id) return;
    setSelectedMatch(null);
    setFullMatch(null);
    setFullMatchError("");
    setUpdateMatchError("");

    try {
      // basic match
      const { resp, data } = await callMs3(
        `/matches/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedMatch(data);
        setEditMatchForm({
          donorId: data.donorId || "",
          organId: data.organId || "",
          recipientId: data.recipientId || "",
          donorBloodType: data.donorBloodType || "",
          recipientBloodType: data.recipientBloodType || "",
          organType: data.organType || "",
          score:
            typeof data.score === "number" ? String(data.score) : "",
          status: data.status || "",
        });
      } else {
        setUpdateMatchError(
          `Failed to load match: ${resp.status} ${JSON.stringify(data)}`
        );
      }
    } catch (err) {
      console.error(err);
      setUpdateMatchError(String(err));
    }

    try {
      // full match (with offers)
      const { resp, data } = await callMs3(
        `/matches/${row.id}/full`,
        "GET",
        token
      );
      if (resp.ok) {
        setFullMatch(data);
      } else {
        setFullMatchError(
          `Failed to load full match: ${resp.status}`
        );
      }
    } catch (err) {
      console.error(err);
      setFullMatchError(String(err));
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    setCreatingMatch(true);
    setCreateMatchError("");

    const body = {
      donorId: createMatchForm.donorId,
      organId: createMatchForm.organId,
      recipientId: createMatchForm.recipientId,
      donorBloodType: createMatchForm.donorBloodType,
      recipientBloodType: createMatchForm.recipientBloodType,
      organType: createMatchForm.organType,
      score: Number(createMatchForm.score) || 0,
      status: createMatchForm.status || "matched",
    };

    try {
      const { resp, data } = await callMs3(
        "/matches",
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        setCreateMatchForm({
          donorId: "",
          organId: "",
          recipientId: "",
          donorBloodType: "",
          recipientBloodType: "",
          organType: "",
          score: 1,
          status: "matched",
        });
        await loadMatches();
      } else {
        setCreateMatchError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateMatchError(String(err));
    } finally {
      setCreatingMatch(false);
    }
  };

  const handleUpdateMatch = async () => {
    if (!selectedMatch?.id) return;
    setUpdateMatchError("");

    const body = {
      donorId: editMatchForm.donorId,
      organId: editMatchForm.organId,
      recipientId: editMatchForm.recipientId,
      donorBloodType: editMatchForm.donorBloodType,
      recipientBloodType: editMatchForm.recipientBloodType,
      organType: editMatchForm.organType,
      score: editMatchForm.score
        ? Number(editMatchForm.score)
        : 0,
      status: editMatchForm.status,
    };

    try {
      const { resp, data } = await callMs3(
        `/matches/${selectedMatch.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedMatch(data);
        await loadMatches();
      } else {
        setUpdateMatchError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateMatchError(String(err));
    }
  };

  const handleDeleteMatch = async () => {
    if (!selectedMatch?.id) return;
    const confirmed = window.confirm(
      `Delete match ${selectedMatch.id}?`
    );
    if (!confirmed) return;

    try {
      const { resp } = await callMs3(
        `/matches/${selectedMatch.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedMatch(null);
        setFullMatch(null);
        await loadMatches();
      } else {
        alert(`Delete match failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete match error: ${err.message}`);
    }
  };

  // ===== Offers state =====
  const [offers, setOffers] = useState([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offersError, setOffersError] = useState("");
  const [offersLimit, setOffersLimit] = useState(25);
  const [offersOffset, setOffersOffset] = useState(0);

  const [selectedOffer, setSelectedOffer] = useState(null);
  const [offerEtag, setOfferEtag] = useState(null); // if you want, but not required

  const [createOfferForm, setCreateOfferForm] = useState({
    matchId: "",
    recipientId: "",
    status: "pending",
  });
  const [createOfferError, setCreateOfferError] = useState("");
  const [creatingOffer, setCreatingOffer] = useState(false);

  const [editOfferForm, setEditOfferForm] = useState({
    matchId: "",
    recipientId: "",
    status: "",
  });
  const [updateOfferError, setUpdateOfferError] = useState("");

  const loadOffers = async () => {
    setOffersLoading(true);
    setOffersError("");

    const limitVal = Number(offersLimit) || 25;
    const offsetVal = Number(offersOffset) || 0;
    const path = `/offers?limit=${limitVal}&offset=${offsetVal}`;

    try {
      const { resp, data } = await callMs3(path, "GET", token);
      if (!resp.ok) {
        setOffersError(`Error ${resp.status}: ${JSON.stringify(data)}`);
        setOffers([]);
        return;
      }

      // Optional: capture ETag from list
      const etag = resp.headers.get("ETag");
      if (etag) {
        setOfferEtag(etag);
      }

      setOffers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setOffersError(String(err));
      setOffers([]);
    } finally {
      setOffersLoading(false);
    }
  };

  const selectOffer = async (row) => {
    if (!row?.id) return;
    setSelectedOffer(null);
    setUpdateOfferError("");

    try {
      const { resp, data } = await callMs3(
        `/offers/${row.id}`,
        "GET",
        token
      );
      if (resp.ok) {
        setSelectedOffer(data);
        setEditOfferForm({
          matchId: data.matchId || "",
          recipientId: data.recipientId || "",
          status: data.status || "",
        });
      } else {
        setUpdateOfferError(
          `Failed to load offer: ${resp.status} ${JSON.stringify(data)}`
        );
      }
    } catch (err) {
      console.error(err);
      setUpdateOfferError(String(err));
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    setCreatingOffer(true);
    setCreateOfferError("");

    const body = {
      matchId: createOfferForm.matchId,
      recipientId: createOfferForm.recipientId,
      status: createOfferForm.status || "pending",
    };

    try {
      const { resp, data } = await callMs3(
        "/offers",
        "POST",
        token,
        body
      );
      if (resp.status === 201 || resp.ok) {
        setCreateOfferForm({
          matchId: "",
          recipientId: "",
          status: "pending",
        });
        await loadOffers();
      } else {
        setCreateOfferError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setCreateOfferError(String(err));
    } finally {
      setCreatingOffer(false);
    }
  };

  const handleUpdateOffer = async () => {
    if (!selectedOffer?.id) return;
    setUpdateOfferError("");

    const body = {
      matchId: editOfferForm.matchId,
      recipientId: editOfferForm.recipientId,
      status: editOfferForm.status,
    };

    try {
      const { resp, data } = await callMs3(
        `/offers/${selectedOffer.id}`,
        "PUT",
        token,
        body
      );
      if (resp.ok) {
        setSelectedOffer(data);
        await loadOffers();
      } else {
        setUpdateOfferError(`Error ${resp.status}: ${JSON.stringify(data)}`);
      }
    } catch (err) {
      console.error(err);
      setUpdateOfferError(String(err));
    }
  };

  const handleDeleteOffer = async () => {
    if (!selectedOffer?.id) return;
    const confirmed = window.confirm(
      `Delete offer ${selectedOffer.id}?`
    );
    if (!confirmed) return;

    try {
      const { resp } = await callMs3(
        `/offers/${selectedOffer.id}`,
        "DELETE",
        token
      );
      if (resp.status === 204 || resp.ok) {
        setSelectedOffer(null);
        await loadOffers();
      } else {
        alert(`Delete offer failed: ${resp.status}`);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete offer error: ${err.message}`);
    }
  };

  // ===== Initial loads when switching tabs =====
  useEffect(() => {
    if (tab === "matches" && matches.length === 0) {
      loadMatches();
    }
    if (tab === "offers" && offers.length === 0) {
      loadOffers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // ===== Render helpers =====
  const renderRunTab = () => (
    <div style={{ marginTop: 12 }}>
      <h3>Run Matching</h3>
      <p>
        This will fetch organs from MS1 and needs from MS2, perform matching,
        create offers, publish events, and delete consumed resources.
      </p>
      <button onClick={handleRunMatching} disabled={isMatching}>
        {isMatching ? "Running matching..." : "Run matching now"}
      </button>

      {matchRunError && (
        <p style={{ color: "red", marginTop: 8 }}>{matchRunError}</p>
      )}

      {matchRunResult && (
        <div style={{ marginTop: 16 }}>
          <h4>Matching Result Summary</h4>
          <p>
            Match count:{" "}
            <strong>{matchRunResult.match_count ?? "N/A"}</strong>
          </p>
          {Array.isArray(matchRunResult.matches) &&
            matchRunResult.matches.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <h5>Sample matches</h5>
                <table
                  border="1"
                  cellPadding="4"
                  style={{ borderCollapse: "collapse", width: "100%" }}
                >
                  <thead>
                    <tr>
                      <th>Match ID</th>
                      <th>Donor ID</th>
                      <th>Organ ID</th>
                      <th>Recipient ID</th>
                      <th>Donor Blood</th>
                      <th>Recipient Blood</th>
                      <th>Organ Type</th>
                      <th>Score</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matchRunResult.matches.map((m, idx) => (
                      <tr key={idx}>
                        <td>{m.match_id}</td>
                        <td>{m.donor_id}</td>
                        <td>{m.organ_id}</td>
                        <td>{m.recipient_id}</td>
                        <td>{m.donor_blood_type}</td>
                        <td>{m.recipient_blood_type}</td>
                        <td>{m.organ_type}</td>
                        <td>{m.score}</td>
                        <td>{m.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      )}
    </div>
  );

  const renderMatchesTab = () => (
    <div style={{ marginTop: 12, display: "flex", gap: 16 }}>
      {/* Left: list + filters */}
      <div style={{ flex: 2, minWidth: 0 }}>
        <h3>Matches</h3>

        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            marginBottom: 8,
            flexWrap: "wrap",
          }}
        >
          <label>
            Limit:{" "}
            <input
              type="number"
              min="1"
              max="200"
              value={matchesLimit}
              onChange={(e) => setMatchesLimit(e.target.value)}
              style={{ width: 70 }}
            />
          </label>
          <label>
            Offset:{" "}
            <input
              type="number"
              min="0"
              value={matchesOffset}
              onChange={(e) => setMatchesOffset(e.target.value)}
              style={{ width: 70 }}
            />
          </label>
          <button onClick={loadMatches} disabled={matchesLoading}>
            {matchesLoading ? "Loading..." : "Reload"}
          </button>
          <button
            onClick={() => {
              const nextOffset =
                Number(matchesOffset) - Number(matchesLimit);
              setMatchesOffset(nextOffset < 0 ? 0 : nextOffset);
            }}
            disabled={matchesLoading || Number(matchesOffset) <= 0}
          >
            Prev page
          </button>
          <button
            onClick={() => {
              const nextOffset =
                Number(matchesOffset) + Number(matchesLimit);
              setMatchesOffset(nextOffset);
            }}
            disabled={matchesLoading}
          >
            Next page
          </button>
        </div>

        {matchesError && (
          <p style={{ color: "red" }}>{matchesError}</p>
        )}

        <table
          border="1"
          cellPadding="4"
          style={{ borderCollapse: "collapse", width: "100%" }}
        >
          <thead>
            <tr>
              <th>ID</th>
              <th>Donor</th>
              <th>Organ</th>
              <th>Recipient</th>
              <th>Donor Blood</th>
              <th>Recipient Blood</th>
              <th>Organ Type</th>
              <th>Score</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => (
              <tr key={m.id}>
                <td>{m.id}</td>
                <td>{m.donorId}</td>
                <td>{m.organId}</td>
                <td>{m.recipientId}</td>
                <td>{m.donorBloodType}</td>
                <td>{m.recipientBloodType}</td>
                <td>{m.organType}</td>
                <td>{m.score}</td>
                <td>{m.status}</td>
                <td>
                  <button onClick={() => selectMatch(m)}>View</button>
                </td>
              </tr>
            ))}
            {matches.length === 0 && !matchesLoading && (
              <tr>
                <td colSpan={10} style={{ textAlign: "center" }}>
                  No matches found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div style={{ marginTop: 16 }}>
          <h4>Create Match</h4>
          <form onSubmit={handleCreateMatch}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <label style={{ flex: "1 1 200px" }}>
                Donor ID:
                <input
                  type="text"
                  value={createMatchForm.donorId}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      donorId: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Organ ID:
                <input
                  type="text"
                  value={createMatchForm.organId}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      organId: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Recipient ID:
                <input
                  type="text"
                  value={createMatchForm.recipientId}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      recipientId: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Donor Blood:
                <input
                  type="text"
                  value={createMatchForm.donorBloodType}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      donorBloodType: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Recipient Blood:
                <input
                  type="text"
                  value={createMatchForm.recipientBloodType}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      recipientBloodType: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Organ Type:
                <input
                  type="text"
                  value={createMatchForm.organType}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      organType: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Score:
                <input
                  type="number"
                  value={createMatchForm.score}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      score: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Status:
                <input
                  type="text"
                  value={createMatchForm.status}
                  onChange={(e) =>
                    setCreateMatchForm((f) => ({
                      ...f,
                      status: e.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <button
              type="submit"
              style={{ marginTop: 8 }}
              disabled={creatingMatch}
            >
              {creatingMatch ? "Creating..." : "Create match"}
            </button>
          </form>
          {createMatchError && (
            <p style={{ color: "red" }}>{createMatchError}</p>
          )}
        </div>
      </div>

      {/* Right: details */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h4>Match Detail</h4>
        {!selectedMatch && <p>No match selected.</p>}
        {selectedMatch && (
          <>
            <pre
              style={{
                background: "#f7f7f7",
                padding: 8,
                maxHeight: 200,
                overflow: "auto",
              }}
            >
{JSON.stringify(selectedMatch, null, 2)}
            </pre>

            <h5>Edit Match</h5>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                marginBottom: 8,
              }}
            >
              <input
                placeholder="Donor ID"
                value={editMatchForm.donorId}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    donorId: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Organ ID"
                value={editMatchForm.organId}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    organId: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Recipient ID"
                value={editMatchForm.recipientId}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    recipientId: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Donor Blood Type"
                value={editMatchForm.donorBloodType}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    donorBloodType: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Recipient Blood Type"
                value={editMatchForm.recipientBloodType}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    recipientBloodType: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Organ Type"
                value={editMatchForm.organType}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    organType: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Score"
                type="number"
                value={editMatchForm.score}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    score: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Status"
                value={editMatchForm.status}
                onChange={(e) =>
                  setEditMatchForm((f) => ({
                    ...f,
                    status: e.target.value,
                  }))
                }
              />
            </div>
            <button onClick={handleUpdateMatch}>Save changes</button>
            <button
              onClick={handleDeleteMatch}
              style={{ marginLeft: 8 }}
            >
              Delete match
            </button>
            {updateMatchError && (
              <p style={{ color: "red" }}>{updateMatchError}</p>
            )}

            <h5 style={{ marginTop: 12 }}>Full Match (with offers)</h5>
            {fullMatchError && (
              <p style={{ color: "red" }}>{fullMatchError}</p>
            )}
            {fullMatch && (
              <pre
                style={{
                  background: "#f7f7f7",
                  padding: 8,
                  maxHeight: 220,
                  overflow: "auto",
                }}
              >
{JSON.stringify(fullMatch, null, 2)}
              </pre>
            )}
          </>
        )}
      </div>
    </div>
  );

  const renderOffersTab = () => (
    <div style={{ marginTop: 12, display: "flex", gap: 16 }}>
      {/* Left: offers list */}
      <div style={{ flex: 2, minWidth: 0 }}>
        <h3>Offers</h3>

        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            marginBottom: 8,
            flexWrap: "wrap",
          }}
        >
          <label>
            Limit:{" "}
            <input
              type="number"
              min="1"
              max="200"
              value={offersLimit}
              onChange={(e) => setOffersLimit(e.target.value)}
              style={{ width: 70 }}
            />
          </label>
          <label>
            Offset:{" "}
            <input
              type="number"
              min="0"
              value={offersOffset}
              onChange={(e) => setOffersOffset(e.target.value)}
              style={{ width: 70 }}
            />
          </label>
          <button onClick={loadOffers} disabled={offersLoading}>
            {offersLoading ? "Loading..." : "Reload"}
          </button>
          <button
            onClick={() => {
              const nextOffset =
                Number(offersOffset) - Number(offersLimit);
              setOffersOffset(nextOffset < 0 ? 0 : nextOffset);
            }}
            disabled={offersLoading || Number(offersOffset) <= 0}
          >
            Prev page
          </button>
          <button
            onClick={() => {
              const nextOffset =
                Number(offersOffset) + Number(offersLimit);
              setOffersOffset(nextOffset);
            }}
            disabled={offersLoading}
          >
            Next page
          </button>
        </div>

        {offersError && (
          <p style={{ color: "red" }}>{offersError}</p>
        )}

        <table
          border="1"
          cellPadding="4"
          style={{ borderCollapse: "collapse", width: "100%" }}
        >
          <thead>
            <tr>
              <th>ID</th>
              <th>Match ID</th>
              <th>Recipient ID</th>
              <th>Status</th>
              <th>Created</th>
              <th>Updated</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((o) => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.matchId}</td>
                <td>{o.recipientId}</td>
                <td>{o.status}</td>
                <td>{o.createdAt}</td>
                <td>{o.updatedAt}</td>
                <td>
                  <button onClick={() => selectOffer(o)}>View</button>
                </td>
              </tr>
            ))}
            {offers.length === 0 && !offersLoading && (
              <tr>
                <td colSpan={7} style={{ textAlign: "center" }}>
                  No offers found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div style={{ marginTop: 16 }}>
          <h4>Create Offer</h4>
          <form onSubmit={handleCreateOffer}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <label style={{ flex: "1 1 200px" }}>
                Match ID:
                <input
                  type="text"
                  value={createOfferForm.matchId}
                  onChange={(e) =>
                    setCreateOfferForm((f) => ({
                      ...f,
                      matchId: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Recipient ID:
                <input
                  type="text"
                  value={createOfferForm.recipientId}
                  onChange={(e) =>
                    setCreateOfferForm((f) => ({
                      ...f,
                      recipientId: e.target.value,
                    }))
                  }
                />
              </label>
              <label style={{ flex: "1 1 200px" }}>
                Status:
                <input
                  type="text"
                  value={createOfferForm.status}
                  onChange={(e) =>
                    setCreateOfferForm((f) => ({
                      ...f,
                      status: e.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <button
              type="submit"
              style={{ marginTop: 8 }}
              disabled={creatingOffer}
            >
              {creatingOffer ? "Creating..." : "Create offer"}
            </button>
          </form>
          {createOfferError && (
            <p style={{ color: "red" }}>{createOfferError}</p>
          )}
        </div>
      </div>

      {/* Right: offer detail */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h4>Offer Detail</h4>
        {!selectedOffer && <p>No offer selected.</p>}
        {selectedOffer && (
          <>
            <pre
              style={{
                background: "#f7f7f7",
                padding: 8,
                maxHeight: 200,
                overflow: "auto",
              }}
            >
{JSON.stringify(selectedOffer, null, 2)}
            </pre>

            <h5>Edit Offer</h5>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                marginBottom: 8,
              }}
            >
              <input
                placeholder="Match ID"
                value={editOfferForm.matchId}
                onChange={(e) =>
                  setEditOfferForm((f) => ({
                    ...f,
                    matchId: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Recipient ID"
                value={editOfferForm.recipientId}
                onChange={(e) =>
                  setEditOfferForm((f) => ({
                    ...f,
                    recipientId: e.target.value,
                  }))
                }
              />
              <input
                placeholder="Status"
                value={editOfferForm.status}
                onChange={(e) =>
                  setEditOfferForm((f) => ({
                    ...f,
                    status: e.target.value,
                  }))
                }
              />
            </div>
            <button onClick={handleUpdateOffer}>Save changes</button>
            <button
              onClick={handleDeleteOffer}
              style={{ marginLeft: 8 }}
            >
              Delete offer
            </button>
            {updateOfferError && (
              <p style={{ color: "red" }}>{updateOfferError}</p>
            )}
          </>
        )}

        {offerEtag && (
          <p style={{ marginTop: 12, fontSize: 12 }}>
            Last list ETag: <code>{offerEtag}</code>
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ marginTop: 16 }}>
      <h2>MS3 Dashboard</h2>
      <div style={{ marginBottom: 12, display: "flex", gap: 8 }}>
        <button
          onClick={() => setTab("run")}
          disabled={tab === "run"}
        >
          Run Matching
        </button>
        <button
          onClick={() => setTab("matches")}
          disabled={tab === "matches"}
        >
          Matches
        </button>
        <button
          onClick={() => setTab("offers")}
          disabled={tab === "offers"}
        >
          Offers
        </button>
      </div>

      {tab === "run" && renderRunTab()}
      {tab === "matches" && renderMatchesTab()}
      {tab === "offers" && renderOffersTab()}
    </div>
  );
}

export default Ms3Dashboard;
