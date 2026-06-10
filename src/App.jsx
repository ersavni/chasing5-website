import { useEffect, useState } from "react";
import logo from "./assets/chasing5-logo.png";

const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRTnSQ4GIJEsrLkWmyh2FFFs1adgdeTz_8k8zO5jJa5J5RnsfMeORnZgIt-2CYmkngPg-YmIUBRUdzu/pub?gid=471331919&single=true&output=csv";

function App() {
  const [stats, setStats] = useState({
    week: "Week 1",
    levelNumber: 0,
    levelReached: "0/5",
    startingBankroll: "$50",
    currentBankroll: "$50",
    lockedProfit: "$0",
    bestBankroll: "$0",
    totalStaked: "$0",
    totalReturned: "$0",
    netProfit: "$0",
    roi: "0%",
    outcome: "Active",
  });

  useEffect(() => {
    fetch(SHEET_URL)
      .then((res) => res.text())
      .then((csv) => {
        const rows = parseCSV(csv);

        const findLabelValue = (label) => {
          for (const row of rows) {
            for (let i = 0; i < row.length; i++) {
              if (clean(row[i]) === clean(label)) {
                return row[i + 1] || "";
              }
            }
          }
          return "";
        };

        const headerIndex = rows.findIndex((row) =>
          row.some((cell) => clean(cell) === "week")
        );

        let activeWeek = {};
        if (headerIndex !== -1) {
          const headers = rows[headerIndex].map((h) => h.trim());
          const activeRow = rows
            .slice(headerIndex + 1)
            .find((row) =>
              row.some((cell) => clean(cell) === "active")
            );

          if (activeRow) {
            headers.forEach((header, index) => {
              activeWeek[header] = activeRow[index] || "";
            });
          }
        }

        const levelNumber =
          Number(activeWeek["Level Number"]) ||
          Number((activeWeek["Level Reached"] || "0/5").split("/")[0]) ||
          0;

        setStats({
          week: activeWeek["Sheet"] || "Week 1",
          levelNumber,
          levelReached: activeWeek["Level Reached"] || `${levelNumber}/5`,
          startingBankroll:
            activeWeek["Starting Bankroll"] ||
            findLabelValue("Starting Bankroll") ||
            "$50",
          currentBankroll:
            findLabelValue("Current/Latest Bankroll") ||
            activeWeek["Final Bankroll"] ||
            "$50",
          lockedProfit:
            findLabelValue("Total Profit Locked") ||
            activeWeek["Profit Locked"] ||
            "$0",
          bestBankroll:
            findLabelValue("Best Bankroll Reached") ||
            activeWeek["Highest Bankroll"] ||
            "$0",
          totalStaked:
            findLabelValue("Total Staked") ||
            activeWeek["Total Staked"] ||
            "$0",
          totalReturned:
            findLabelValue("Total Returned") ||
            activeWeek["Total Returned"] ||
            "$0",
          netProfit:
            findLabelValue("Net Profit/Loss") ||
            "$0",
          roi:
            findLabelValue("ROI") ||
            "0%",
          outcome:
            activeWeek["Outcome"] ||
            "Active",
        });
      })
      .catch((err) => {
        console.log("Could not load Google Sheet", err);
      });
  }, []);

  return (
    <div style={styles.page}>
      <nav style={styles.nav}>
        <div style={styles.brand}>
          <img src={logo} alt="Chasing 5 Logo" style={styles.logo} />
          <span style={styles.brandText}>CHASING 5</span>
        </div>

        <div style={styles.navLinks}>
          <a href="#home" style={styles.navLink}>HOME</a>
          <a href="#tracker" style={styles.navLink}>TRACKER</a>
          <a href="#history" style={styles.navLink}>HISTORY</a>
          <a href="#rules" style={styles.navLink}>RULES</a>
          <a
            href="https://www.youtube.com"
            target="_blank"
            rel="noreferrer"
            style={{ ...styles.navLink, color: "#B66DFF" }}
          >
            YOUTUBE
          </a>
        </div>
      </nav>

      <section id="home" style={styles.hero}>
        <img src={logo} alt="Chasing 5 Logo" style={styles.heroLogo} />

        <h1 style={styles.title}>CHASING 5</h1>

        <p style={styles.tagline}>5 Bets. One Weekend. One Shot.</p>

        <p style={styles.subtext}>
          Minimum odds 3.00. Reinvest 90%. Bank 10%. One loss ends the run.
        </p>
      </section>

      <section id="tracker" style={styles.challenge}>
        <h2 style={styles.sectionTitle}>Current Challenge</h2>
        <h3 style={styles.week}>{stats.week}</h3>
        <p style={styles.level}>Level {stats.levelReached}</p>

        <div style={styles.levelBoxes}>
          {[1, 2, 3, 4, 5].map((level) => {
            const won = level <= stats.levelNumber;

            return (
              <div
                key={level}
                style={{
                  ...styles.levelBox,
                  background: won
                    ? "linear-gradient(145deg, #38ef7d, #11998e)"
                    : styles.levelBox.background,
                  boxShadow: won
                    ? "0 0 24px rgba(56,239,125,0.75)"
                    : styles.levelBox.boxShadow,
                }}
              >
                {won ? "✅" : level}
              </div>
            );
          })}
        </div>

        <p style={styles.status}>Status: {stats.outcome}</p>
      </section>

      <section style={styles.statsGrid}>
        <StatCard title="Starting Bankroll" value={stats.startingBankroll} />
        <StatCard title="Current Bankroll" value={stats.currentBankroll} />
        <StatCard title="Locked Profit" value={stats.lockedProfit} />
      </section>

      <section style={styles.statsGrid}>
        <StatCard title="Best Bankroll" value={stats.bestBankroll} />
        <StatCard title="Total Staked" value={stats.totalStaked} />
        <StatCard title="Total Returned" value={stats.totalReturned} />
      </section>

      <section id="history" style={styles.trialSection}>
        <div style={styles.trialHeader}>
          <p style={styles.kicker}>OFFICIAL TRACKER</p>
          <h2 style={styles.trialTitle}>Current Numbers</h2>
        </div>

        <div style={styles.trialCard}>
          <BetRow bet="Current Week" amount={stats.week} result="📊" />
          <BetRow bet="Level Reached" amount={stats.levelReached} result="🎯" />
          <BetRow bet="Net Profit/Loss" amount={stats.netProfit} result="💰" />
          <BetRow bet="ROI" amount={stats.roi} result="📈" />
        </div>
      </section>

      <section style={styles.trialSection}>
        <div style={styles.trialHeader}>
          <p style={styles.kicker}>TRIAL RUN</p>
          <h2 style={styles.trialTitle}>The One Point Heartbreak</h2>
          <p style={styles.trialText}>
            This run happened before the official Chasing 5 tracker started.
            It is part of the story, but not counted in official stats.
          </p>
        </div>

        <div style={styles.trialCard}>
          <BetRow bet="Bet 1" amount="$50 → $210" result="✅" />
          <BetRow bet="Bet 2" amount="$210 → $1,134" result="✅" />
          <BetRow bet="Bet 3" amount="$1,134 → $4,434" result="✅" />
          <BetRow bet="Bet 4" amount="Lost by 1 point" result="❌" />

          <div style={styles.trialStats}>
            <MiniStat title="Peak Bankroll" value="$4,434" />
            <MiniStat title="Level Reached" value="4 / 5" />
            <MiniStat title="Official Stats" value="Not Counted" />
          </div>
        </div>
      </section>

      <section id="rules" style={styles.trialSection}>
        <div style={styles.trialHeader}>
          <p style={styles.kicker}>OFFICIAL RULES</p>
          <h2 style={styles.trialTitle}>How Chasing 5 Works</h2>
        </div>

        <div style={styles.trialCard}>
          <p style={styles.rule}>✅ Start each official challenge with $50</p>
          <p style={styles.rule}>✅ Every bet must be minimum odds of 3.00</p>
          <p style={styles.rule}>✅ Reinvest 90% after every win</p>
          <p style={styles.rule}>✅ Bank 10% profit after every win</p>
          <p style={styles.rule}>❌ One loss ends the challenge</p>
          <p style={styles.rule}>🏆 5 wins completes the challenge</p>
        </div>
      </section>
    </div>
  );
}

function parseCSV(csv) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    const next = csv[i + 1];

    if (char === '"' && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (value || row.length) {
        row.push(value.trim());
        rows.push(row);
      }
      row = [];
      value = "";
      if (char === "\r" && next === "\n") i++;
    } else {
      value += char;
    }
  }

  if (value || row.length) {
    row.push(value.trim());
    rows.push(row);
  }

  return rows;
}

function clean(value) {
  return String(value || "")
    .replace(/"/g, "")
    .trim()
    .toLowerCase();
}

function StatCard({ title, value }) {
  return (
    <div style={styles.statCard}>
      <h3 style={styles.statTitle}>{title}</h3>
      <div style={styles.statValue}>{value}</div>
    </div>
  );
}

function MiniStat({ title, value }) {
  return (
    <div style={styles.miniStat}>
      <div style={styles.miniTitle}>{title}</div>
      <div style={styles.miniValue}>{value}</div>
    </div>
  );
}

function BetRow({ bet, amount, result }) {
  return (
    <div style={styles.betRow}>
      <div>{bet}</div>
      <div style={{ color: "#ddd" }}>{amount}</div>
      <div style={styles.betResult}>{result}</div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background:
      "radial-gradient(circle at top, #15102b 0%, #050505 38%, #000 100%)",
    color: "white",
    fontFamily: "Arial, sans-serif",
    scrollBehavior: "smooth",
  },

  nav: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "18px 60px",
    borderBottom: "1px solid rgba(125,249,255,0.15)",
    background: "rgba(0,0,0,0.35)",
    position: "sticky",
    top: 0,
    zIndex: 10,
  },

  brand: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  logo: {
    width: "58px",
    height: "58px",
    borderRadius: "50%",
    objectFit: "cover",
    boxShadow: "0 0 18px rgba(125,249,255,0.55)",
  },

  brandText: {
    fontSize: "28px",
    fontWeight: "900",
    color: "#7DF9FF",
    textShadow: "0 0 12px #7DF9FF",
    letterSpacing: "2px",
  },

  navLinks: {
    display: "flex",
    gap: "32px",
    fontWeight: "800",
    fontSize: "16px",
    letterSpacing: "1px",
  },

  navLink: {
    color: "white",
    textDecoration: "none",
    cursor: "pointer",
  },

  hero: {
    textAlign: "center",
    padding: "60px 20px 40px",
  },

  heroLogo: {
    width: "190px",
    height: "190px",
    borderRadius: "50%",
    objectFit: "cover",
    marginBottom: "22px",
    boxShadow: "0 0 35px rgba(125,249,255,0.5)",
  },

  title: {
    fontSize: "64px",
    lineHeight: "1",
    margin: 0,
    color: "#7DF9FF",
    textShadow: "0 0 28px #7DF9FF",
    letterSpacing: "4px",
  },

  tagline: {
    fontSize: "28px",
    marginTop: "18px",
    color: "#B66DFF",
    textShadow: "0 0 18px #B66DFF",
    fontWeight: "800",
  },

  subtext: {
    color: "#ddd",
    marginTop: "18px",
    fontSize: "18px",
  },

  challenge: {
    maxWidth: "1000px",
    margin: "0 auto",
    padding: "35px 20px",
    textAlign: "center",
  },

  sectionTitle: {
    color: "#7DF9FF",
    fontSize: "34px",
    margin: 0,
  },

  week: {
    fontSize: "44px",
    fontWeight: "900",
    margin: "16px 0 0",
  },

  level: {
    fontSize: "24px",
    color: "#ddd",
    marginTop: "8px",
  },

  status: {
    marginTop: "20px",
    color: "#B66DFF",
    fontWeight: "900",
    fontSize: "20px",
  },

  levelBoxes: {
    display: "flex",
    justifyContent: "center",
    gap: "18px",
    marginTop: "30px",
  },

  levelBox: {
    width: "62px",
    height: "62px",
    borderRadius: "15px",
    background:
      "linear-gradient(145deg, rgba(125,249,255,0.25), rgba(182,109,255,0.38))",
    border: "1px solid rgba(255,255,255,0.25)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontSize: "26px",
    fontWeight: "900",
    color: "#fff",
    boxShadow: "0 0 18px rgba(182,109,255,0.35)",
  },

  statsGrid: {
    maxWidth: "1100px",
    margin: "60px auto",
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "24px",
    padding: "0 20px",
  },

  statCard: {
    background: "rgba(255,255,255,0.07)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "24px",
    padding: "36px",
    textAlign: "center",
    boxShadow: "0 0 25px rgba(0,0,0,0.45)",
  },

  statTitle: {
    color: "#fff",
    fontSize: "22px",
    marginBottom: "18px",
  },

  statValue: {
    fontSize: "58px",
    fontWeight: "900",
    color: "#7DF9FF",
    textShadow: "0 0 18px rgba(125,249,255,0.65)",
  },

  trialSection: {
    maxWidth: "1000px",
    margin: "80px auto",
    padding: "0 20px 90px",
  },

  trialHeader: {
    textAlign: "center",
    marginBottom: "28px",
  },

  kicker: {
    color: "#7DF9FF",
    fontWeight: "900",
    letterSpacing: "3px",
    marginBottom: "8px",
  },

  trialTitle: {
    color: "#B66DFF",
    fontSize: "38px",
    margin: 0,
    textShadow: "0 0 16px #B66DFF",
  },

  trialText: {
    color: "#ccc",
    maxWidth: "700px",
    margin: "16px auto 0",
    fontSize: "17px",
    lineHeight: "1.5",
  },

  trialCard: {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(125,249,255,0.18)",
    borderRadius: "24px",
    padding: "30px",
    boxShadow: "0 0 25px rgba(125,249,255,0.08)",
  },

  rule: {
    fontSize: "22px",
    margin: "18px 0",
  },

  betRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1.5fr 80px",
    padding: "18px 0",
    borderBottom: "1px solid rgba(255,255,255,0.1)",
    fontSize: "20px",
    alignItems: "center",
  },

  betResult: {
    textAlign: "right",
    fontSize: "26px",
  },

  trialStats: {
    marginTop: "26px",
    paddingTop: "22px",
    borderTop: "1px solid rgba(255,255,255,0.15)",
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "15px",
    textAlign: "center",
  },

  miniStat: {
    background: "rgba(255,255,255,0.06)",
    borderRadius: "16px",
    padding: "20px",
    border: "1px solid rgba(255,255,255,0.08)",
  },

  miniTitle: {
    color: "#aaa",
    fontSize: "14px",
    marginBottom: "8px",
  },

  miniValue: {
    color: "#7DF9FF",
    fontSize: "24px",
    fontWeight: "900",
  },
};

export default App;