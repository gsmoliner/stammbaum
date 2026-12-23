import { Navigate, Route, Routes } from "react-router";
import { Startseite } from "@/views/Startseite";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Startseite />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
