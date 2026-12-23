import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import StayInYourLaneGame from "./game/StayInYourLaneGame";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import { SiteFooter } from "./SiteFooter";

const portalBuild = import.meta.env.VITE_PORTAL === "1";
const Router = portalBuild ? HashRouter : BrowserRouter;

function GamePage() {
  return (
    <div className="app-shell">
      <StayInYourLaneGame />
      <SiteFooter />
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<GamePage />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
