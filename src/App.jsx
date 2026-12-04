import { BrowserRouter, Routes, Route } from "react-router-dom";
import { EhrProvider } from "./context/EhrContext";
import Launch from "./pages/Launch";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import Inspector from "./pages/Inspector";
import DiagnosticVerifier from "./pages/DiagnosticVerifier";
import FhirDataFetcher from "./pages/FhirDataFetcher";
import Header from "./components/Header";
import Footer from "./components/Footer";

function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <EhrProvider>
        <div style={{
          width: '100%',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <Header />
          <main style={{
            flex: 1,
            overflowY: 'auto',
            position: 'relative',
            background: 'var(--bg-color)'
          }}>
            <Routes>
              {/* Step 1: EHR 呼叫此路徑進行啟動 */}
              <Route path="/launch" element={<Launch />} />

              {/* Step 2: 授權回來後顯示主畫面 */}
              <Route path="/" element={<Home />} />

              {/* Step 3: 管理員工具頁面 */}
              <Route path="/admin" element={<Admin />} />

              {/* Step 4: 資料檢查工具 (獨立頁面) */}
              <Route path="/inspector" element={<Inspector />} />
              <Route path="/diagnostic-verifier" element={<DiagnosticVerifier />} />
              <Route path="/fhir-fetcher" element={<FhirDataFetcher />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </EhrProvider>
    </BrowserRouter>
  );
}

export default App;