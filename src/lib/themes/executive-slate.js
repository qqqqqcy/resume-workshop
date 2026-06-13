function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDate(value) {
  if (!value) {
    return "至今";
  }

  const match = /^(\d{4})(?:-(\d{2}))?(?:-\d{2})?$/.exec(value);
  if (!match) {
    return escapeHtml(value);
  }

  const [, year, month] = match;
  return month ? `${year}.${month}` : year;
}

function formatDateRange(startDate, endDate) {
  if (!startDate && !endDate) {
    return "";
  }

  return `${formatDate(startDate)} - ${formatDate(endDate)}`;
}

function renderList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return "";
  }

  return `<ul>${items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("")}</ul>`;
}

function renderContact(basics) {
  const parts = [
    basics.email,
    basics.phone,
    basics.birthDate ? `出生年月：${formatDate(basics.birthDate)}` : "",
    basics.gender ? `性别：${basics.gender}` : "",
    basics.location?.city,
    basics.url
  ].filter(Boolean);

  if (parts.length === 0) {
    return "";
  }

  return `<div class="contact">${parts
    .map((part) => `<div>${escapeHtml(part)}</div>`)
    .join("")}</div>`;
}

function renderSkills(skills) {
  if (!Array.isArray(skills) || skills.length === 0) {
    return "";
  }

  return `
    <section class="sidebar-section">
      <h2>技能</h2>
      ${skills
        .map((skill) => {
          const keywords = Array.isArray(skill.keywords)
            ? skill.keywords.join(", ")
            : "";
          return `
            <div class="sidebar-item">
              <div class="sidebar-item-title">${escapeHtml(skill.name)}</div>
              <div>${escapeHtml(keywords)}</div>
            </div>
          `;
        })
        .join("")}
    </section>
  `;
}

function renderEducation(education) {
  if (!Array.isArray(education) || education.length === 0) {
    return "";
  }

  return `
    <section class="sidebar-section">
      <h2>教育经历</h2>
      ${education
        .map((item) => {
          const degree = [item.studyType, item.area].filter(Boolean).join("｜");
          return `
            <div class="sidebar-item">
              <div class="sidebar-item-title">${escapeHtml(item.institution)}</div>
              ${degree ? `<div>${escapeHtml(degree)}</div>` : ""}
              ${item.startDate || item.endDate ? `<div>${escapeHtml(formatDateRange(item.startDate, item.endDate))}</div>` : ""}
            </div>
          `;
        })
        .join("")}
    </section>
  `;
}

function renderLanguages(languages) {
  if (!Array.isArray(languages) || languages.length === 0) {
    return "";
  }

  return `
    <section class="sidebar-section">
      <h2>语言能力</h2>
      ${languages
        .map(
          (item) => `
            <div class="sidebar-item">
              <div class="sidebar-item-title">${escapeHtml(item.language)}</div>
              ${item.fluency ? `<div>${escapeHtml(item.fluency)}</div>` : ""}
            </div>
          `
        )
        .join("")}
    </section>
  `;
}

function renderSidebarAwards(awards) {
  if (!Array.isArray(awards) || awards.length === 0) {
    return "";
  }

  return `
    <section class="sidebar-section">
      <h2>获奖经历</h2>
      ${awards
        .map(
          (item) => `
            <div class="sidebar-item sidebar-award-item">
              <div class="sidebar-item-title">${escapeHtml(item.title)}</div>
              ${item.awarder ? `<div>${escapeHtml(item.awarder)}</div>` : ""}
              ${item.date ? `<div>${escapeHtml(item.date)}</div>` : ""}
            </div>
          `
        )
        .join("")}
    </section>
  `;
}

function renderWork(work) {
  if (!Array.isArray(work) || work.length === 0) {
    return "";
  }

  return `
    <section>
      <h2 class="section-title">工作经历</h2>
      ${work
        .map(
          (item) => `
            <article class="entry">
              <div class="entry-header">
                <div>
                  <h3>
                    ${escapeHtml(item.position)}
                    ${item.name ? `<span class="entry-subtitle-inline">｜${escapeHtml(item.name)}</span>` : ""}
                  </h3>
                </div>
                ${item.startDate || item.endDate ? `<div class="entry-date">${escapeHtml(formatDateRange(item.startDate, item.endDate))}</div>` : ""}
              </div>
              ${item.summary ? `<p>${escapeHtml(item.summary)}</p>` : ""}
              ${renderList(item.highlights)}
            </article>
          `
        )
        .join("")}
    </section>
  `;
}

function renderProjects(projects) {
  if (!Array.isArray(projects) || projects.length === 0) {
    return "";
  }

  return `
    <section>
      <h2 class="section-title">项目经历</h2>
      ${projects
        .map(
          (item) => `
            <article class="entry">
              <div class="entry-header">
                <div>
                  <h3>
                    ${escapeHtml(item.name)}
                    ${item.entity ? `<span class="entry-subtitle-inline">｜${escapeHtml(item.entity)}</span>` : ""}
                  </h3>
                </div>
                ${item.startDate || item.endDate ? `<div class="entry-date">${escapeHtml(formatDateRange(item.startDate, item.endDate))}</div>` : ""}
              </div>
              ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ""}
              ${renderList(item.highlights)}
            </article>
          `
        )
        .join("")}
    </section>
  `;
}

export function render(resume) {
  const basics = resume?.basics ?? {};

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(basics.name || "简历")} - 简历</title>
    <style>
      :root {
        color-scheme: light;
        --slate-900: #1f2937;
        --slate-800: #334155;
        --slate-700: #475569;
        --slate-600: #64748b;
        --slate-300: #cbd5e1;
        --slate-200: #e2e8f0;
        --slate-100: #f1f5f9;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: var(--slate-800);
        background: #eef2f7;
      }
      .layout {
        display: grid;
        grid-template-columns: 260px 1fr;
        max-width: 1020px;
        margin: 0 auto;
        background: #fff;
        min-height: 100vh;
        box-shadow: 0 0 40px rgba(15, 23, 42, 0.12);
      }
      .sidebar {
        padding: 42px 28px;
        color: #fff;
        background: linear-gradient(180deg, var(--slate-700) 0%, var(--slate-800) 100%);
      }
      .main {
        padding: 42px 36px;
      }
      h1, h2, h3, p, ul {
        margin-top: 0;
      }
      h1 {
        margin-bottom: 12px;
        font-size: 36px;
        line-height: 1.2;
        letter-spacing: -0.02em;
      }
      .avatar {
        margin-bottom: 18px;
        display: flex;
        justify-content: flex-start;
      }
      .avatar img {
        width: 100px;
        height: 100px;
        border-radius: 50%;
        object-fit: cover;
        border: 3px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.25);
      }
      .label {
        margin-bottom: 22px;
        padding-bottom: 22px;
        color: var(--slate-200);
        border-bottom: 2px solid rgba(255, 255, 255, 0.2);
        font-size: 14px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .contact,
      .sidebar-item {
        font-size: 13px;
        line-height: 1.7;
        color: var(--slate-200);
      }
      .contact div + div,
      .sidebar-item + .sidebar-item {
        margin-top: 6px;
      }
      .sidebar-section {
        margin-top: 24px;
      }
      .sidebar-section h2 {
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 2px solid rgba(255, 255, 255, 0.25);
        font-size: 14px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .sidebar-item-title {
        color: #fff;
        font-weight: 700;
      }
      .summary {
        margin-bottom: 22px;
        font-size: 14px;
        line-height: 1.75;
        white-space: pre-line;
      }
      .section-title {
        margin: 28px 0 14px;
        padding-bottom: 8px;
        border-bottom: 3px solid var(--slate-700);
        font-size: 18px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .section-title:first-child {
        margin-top: 0;
      }
      .entry {
        margin-bottom: 22px;
      }
      .compact-entry {
        margin-bottom: 14px;
      }
      .entry-header {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        align-items: baseline;
        margin-bottom: 8px;
      }
      .entry h3 {
        margin-bottom: 4px;
        font-size: 16px;
        line-height: 1.45;
        color: var(--slate-900);
      }
      .entry-subtitle {
        font-size: 14px;
        font-weight: 600;
        color: var(--slate-700);
      }
      .entry-subtitle-inline {
        display: inline;
        margin-left: 0;
        font-size: inherit;
        font-weight: 600;
        color: var(--slate-700);
      }
      .entry-date {
        flex-shrink: 0;
        color: var(--slate-600);
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
      }
      p,
      li {
        font-size: 14px;
        line-height: 1.65;
      }
      ul {
        padding-left: 18px;
        margin-bottom: 0;
      }
      .sidebar-award-item {
        line-height: 1.55;
      }
      @media (max-width: 900px) {
        .layout {
          grid-template-columns: 1fr;
        }
      }
      @media print {
        body {
          background: #fff;
        }
        .layout {
          box-shadow: none;
          min-height: auto;
        }
      }
    </style>
  </head>
  <body>
    <div class="layout">
      <aside class="sidebar">
        <header>
          ${basics.image ? `<div class="avatar"><img src="${escapeHtml(basics.image)}" alt="${escapeHtml(basics.name || "avatar")}"></div>` : ""}
          <h1>${escapeHtml(basics.name || "")}</h1>
          ${basics.label ? `<div class="label">${escapeHtml(basics.label)}</div>` : ""}
        </header>
        ${renderContact(basics)}
        ${renderEducation(resume?.education)}
        ${renderSkills(resume?.skills)}
        ${renderLanguages(resume?.languages)}
        ${renderSidebarAwards(resume?.awards)}
      </aside>
      <main class="main">
        ${basics.summary ? `<div class="summary">${escapeHtml(basics.summary)}</div>` : ""}
        ${renderWork(resume?.work)}
        ${renderProjects(resume?.projects)}
      </main>
    </div>
  </body>
</html>`;
}

const executiveSlateTheme = { render };

export default executiveSlateTheme;
