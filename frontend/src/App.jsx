import { useState } from "react";
import axios from "axios";
import Login from "./pages/Login";
import DistributionDashboard from "./pages/DistributionDashboard";
import "./App.css";
import "./index.css";


const API_URL = "http://127.0.0.1:8000";

function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("vivo_token");
    const role = localStorage.getItem("vivo_role");
    const username = localStorage.getItem("vivo_username");

    if (token && (role === "wholesale" || role === "retail")) {
      return { role, username };
    }

    return null;
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (email, password) => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email,
        password,
      });

      const { access_token, user: loggedInUser } = response.data;

      const role = loggedInUser?.role;
      const username = loggedInUser?.username;

      if (role !== "wholesale" && role !== "retail") {
        throw new Error("Invalid user role received from server.");
      }

      localStorage.setItem("vivo_token", access_token);
      localStorage.setItem("vivo_role", role);
      localStorage.setItem("vivo_username", username);

      setUser({ role, username });

    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.message ||
        "Unable to connect to server."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("vivo_token");
    localStorage.removeItem("vivo_role");
    localStorage.removeItem("vivo_username");

    setUser(null);
    setError("");
  };

  if (user) {
    return (
      <DistributionDashboard
        key={user.role}
        role={user.role}
        username={user.username}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      <Login onLogin={handleLogin} />

      {error && (
        <p style={{ color: "red", textAlign: "center", marginTop: "10px" }}>
          {error}
        </p>
      )}

      {loading && (
        <p style={{ textAlign: "center" }}>Logging in...</p>
      )}
    </>
  );
}

export default App;
