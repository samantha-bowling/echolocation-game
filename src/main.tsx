import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { resetProgressIfScoringChanged } from "./lib/game/scoringVersion";

// Progress saved under the old scoring and level curve no longer applies
resetProgressIfScoringChanged();

createRoot(document.getElementById("root")!).render(<App />);
