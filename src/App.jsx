import { useState } from "react";
import ScreenshotPage from "./ScreenshotPage";
import IconPage from "./IconPage";

export default function App() {
  const [page, setPage] = useState("screenshots");
  const [darkMode, setDarkMode] = useState(false);

  return (
    <div className={darkMode ? "app appDark" : "app"}>
      <header className="mainNav">
        <button
          className="projectBrand"
          type="button"
          onClick={() => setPage("screenshots")}
        >
          ResizeKit
        </button>

        <div className="mainNavActions">
          <nav>
            <button
              type="button"
              className={page === "screenshots" ? "mainNavActive" : ""}
              onClick={() => setPage("screenshots")}
            >
              Screenshot Resizer
            </button>

            <button
              type="button"
              className={page === "icons" ? "mainNavActive" : ""}
              onClick={() => setPage("icons")}
            >
              App Icon Generator
            </button>
          </nav>

          <button
            className="themeToggle"
            type="button"
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            title={darkMode ? "Light mode" : "Dark mode"}
            onClick={() => setDarkMode(current => !current)}
          >
            {darkMode ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2.2M12 19.8V22M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2 12h2.2M19.8 12H22M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.4 14.6A7.9 7.9 0 0 1 9.4 3.6a8.5 8.5 0 1 0 11 11Z" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {page === "screenshots" ? <ScreenshotPage /> : <IconPage />}
    </div>
  );
}
