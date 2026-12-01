import React from "react";
import QTMocChauStandalone from "./standalone/QTMocChauStandalone";

/**
 * Temporary full-site replacement preview.
 * Booking/member data in this standalone build remains browser-local until
 * Firebase/server persistence is migrated and verified.
 */
export default function App() {
  return <QTMocChauStandalone />;
}
