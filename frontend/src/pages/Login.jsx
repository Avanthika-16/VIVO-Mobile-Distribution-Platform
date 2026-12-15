import { useState } from "react";
import { Smartphone, Lock, Mail, Eye, EyeOff } from "lucide-react";

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin(email, password);
  };

  return (
    <div className="login-container">
      <div className="login-brand-panel">
        <div className="login-brand">
          <div className="login-logo">V</div>
          <div>
            <h2>VIVO</h2>
            <span>Distribution Management System</span>
          </div>
        </div>

        <div className="login-brand-content">
          <Smartphone size={55} strokeWidth={1.3} />
          <h1>Manage Your Distribution Business Smarter.</h1>
          <p>
            A centralized platform for managing products, inventory,
            wholesale operations and retail sales.
          </p>
        </div>

        <div className="login-brand-footer">
          VIVO Distribution ERP · Business Management Platform
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-form-wrapper">
          <span className="login-welcome">WELCOME BACK</span>
          <h1>Sign in to your account</h1>
          <p>Enter your credentials to access your workspace.</p>

          <form onSubmit={handleSubmit}>
            <label>Email Address</label>
            <div className="login-input">
              <Mail size={18} />
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label>Password</label>
            <div className="login-input">
              <Lock size={18} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button type="submit" className="login-submit">
              Sign In
            </button>
          </form>

          <div className="login-security">
            <Lock size={14} />
            Secure access to your business platform
          </div>
        </div>
      </div>
    </div>
  );
}
