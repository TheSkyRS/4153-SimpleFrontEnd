// src/App.jsx
import { useEffect, useState } from "react";
import {
  auth,
  provider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  getIdToken,
  getIdTokenResult,
} from "./firebase";
import Ms1Dashboard from "./Ms1Dashboard";
import Ms2Dashboard from "./Ms2Dashboard";
import Ms3Dashboard from "./Ms3Dashboard";

// through Vite proxy, don't directly write api-gateway URL
const GATEWAY_BASE_URL = "/api";

// call ms1
export async function callMs1(path, method, token, body, extraHeaders = {}) {
  const url = `${GATEWAY_BASE_URL}/ms1${path.startsWith("/") ? path : `/${path}`}`;

  const headers = {
    Authorization: `Bearer ${token}`,
    ...extraHeaders,
  };

  if (body && method !== "GET" && method !== "DELETE") {
    headers["Content-Type"] = "application/json";
  }

  const resp = await fetch(url, {
    method,
    headers,
    body: body && method !== "GET" && method !== "DELETE" ? JSON.stringify(body) : undefined,
  });

  const text = await resp.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  return { resp, data };
}

export async function callMs2(path, method, token, body, extraHeaders = {}) {
  const url = `${GATEWAY_BASE_URL}/ms2${path.startsWith("/") ? path : `/${path}`}`;
  const headers = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  const resp = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  return { resp, data };
}

export async function callMs3(path, method, token, body, extraHeaders = {}) {
  const url = `${GATEWAY_BASE_URL}/ms3${path.startsWith("/") ? path : `/${path}`}`;
  const headers = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  const resp = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  return { resp, data };
}



function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState("");
  const [roles, setRoles] = useState([]);
  const [activeTab, setActiveTab] = useState("ms1");
  const [log, setLog] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUser(null);
        setToken("");
        setRoles([]);
        return;
      }
      setUser(u);
      const t = await getIdToken(u, true);
      setToken(t);
      const result = await getIdTokenResult(u);
      const claims = result.claims;
      const r = claims.roles || [];
      setRoles(Array.isArray(r) ? r : [r]);
    });
    return () => unsub();
  }, []);

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, provider);
      const u = result.user;
      const t = await getIdToken(u, true);
      setUser(u);
      setToken(t);
      const result2 = await getIdTokenResult(u);
      const claims = result2.claims;
      const r = claims.roles || [];
      setRoles(Array.isArray(r) ? r : [r]);
      setLog("Login success");
    } catch (err) {
      console.error(err);
      setLog(`Login failed: ${err.code} - ${err.message}`);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setToken("");
    setRoles([]);
    setLog("Logged out");
  };

  const isMs1Admin = roles.includes("ms1admin");
  const isMs2Admin = roles.includes("ms2admin");
  const isMs3Admin = roles.includes("ms3admin");

  return (
    <div style={{ padding: 20, fontFamily: "system-ui, sans-serif" }}>
      <h1>Organ Matching Admin Portal</h1>

      {/* Login */}
      <div style={{ marginBottom: 16 }}>
        {!user ? (
          <button onClick={handleLogin}>Login with Google</button>
        ) : (
          <>
            <span>
              Logged in as <b>{user.email}</b>
            </span>
            <button onClick={handleLogout} style={{ marginLeft: 8 }}>
              Logout
            </button>
          </>
        )}
      </div>

      {/* User role info */}
      <div style={{ marginBottom: 16 }}>
        <h3>User / Roles</h3>
        <pre style={{ background: "#f5f5f5", padding: 8 }}>
          {user
            ? JSON.stringify(
                {
                  email: user.email,
                  uid: user.uid,
                  roles,
                },
                null,
                2
              )
            : "(not logged in)"}
        </pre>
      </div>

      {/* Dashboard choice (3 microservices) */}
      <div style={{ marginBottom: 16, display: "flex", gap: 8 }}>
        <button
          disabled={!isMs1Admin}
          onClick={() => setActiveTab("ms1")}
        >
          MS1 Dashboard {isMs1Admin ? "" : "(no access)"}
        </button>
        <button
          disabled={!isMs2Admin}
          onClick={() => setActiveTab("ms2")}
        >
          MS2 Dashboard {isMs2Admin ? "" : "(no access)"}
        </button>
        <button
          disabled={!isMs3Admin}
          onClick={() => setActiveTab("ms3")}
        >
          MS3 Dashboard {isMs3Admin ? "" : "(no access)"}
        </button>
      </div>

      {/* after login, reload tab contents */}
      {user && token && activeTab === "ms1" && (
        <Ms1Dashboard token={token} roles={roles} />
      )}

      {user && token && activeTab === "ms2" && (
        <Ms2Dashboard token={token} roles={roles} />
      )}

      {user && token && activeTab === "ms3" && (
        <Ms3Dashboard token={token} roles={roles} />
      )}

      <div style={{ marginTop: 24 }}>
        <h3>Log</h3>
        <pre style={{ background: "#f0f0f0", padding: 8, minHeight: 60 }}>
          {log || "(no log yet)"}
        </pre>
      </div>
    </div>
  );
}

export default App;
