function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(value) {
  if (!value) return '至今';
  const match = /^(\d{4})(?:-(\d{2}))?(?:-\d{2})?$/.exec(value);
  if (!match) return escapeHtml(value);
  const [, year, month] = match;
  return month ? `${year}/${month}` : year;
}

function formatDateRange(startDate, endDate) {
  if (!startDate && !endDate) return '';
  return `${formatDate(startDate)} - ${formatDate(endDate)}`;
}

function renderHighlights(items = [], ordered = false) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const tag = ordered ? 'ol' : 'ul';
  return `<${tag} class="mc-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`;
}

function renderMetaItem(label, value) {
  if (!value) return '';
  return `
    <div class="mc-meta-item">
      <span class="mc-meta-label">${escapeHtml(label)}</span>
      <span class="mc-meta-value">${escapeHtml(value)}</span>
    </div>
  `;
}

function renderContactLine(icon, value, href = '') {
  if (!value) return '';
  const content = href
    ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(value)}</a>`
    : escapeHtml(value);
  return `
    <div class="mc-contact-item">
      <span class="mc-contact-icon">${icon}</span>
      <span class="mc-contact-text">${content}</span>
    </div>
  `;
}

function renderSummary(summary) {
  if (!summary) return '';
  return `
    <section class="mc-summary">
      <p>${escapeHtml(summary).replaceAll('\n', '<br>')}</p>
    </section>
  `;
}

function renderWork(work = []) {
  if (!Array.isArray(work) || work.length === 0) return '';
  return `
    <section class="mc-section">
      <div class="mc-section-grid">
        <div class="mc-section-side mc-section-side-stack">
          <h2>工作经历</h2>
          <div class="mc-side-items">
            ${work.map((item) => `
              <div class="mc-side-item mc-side-item-work">
                <div class="mc-side-item-title">${escapeHtml((item.name || '').split('｜')[0] || item.name || '')}</div>
                <div class="mc-side-item-date">${escapeHtml(formatDateRange(item.startDate, item.endDate))}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="mc-section-main">
          ${work.map((item) => `
            <article class="mc-entry mc-work-entry">
              <div class="mc-entry-body mc-entry-body-work">
                <div class="mc-entry-company">${escapeHtml(item.name || '')}</div>
                <h3>${escapeHtml(item.position || '')}</h3>
                ${item.summary ? `<p class="mc-entry-summary">${escapeHtml(item.summary)}</p>` : ''}
                ${renderHighlights(item.highlights)}
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    </section>
  `;
}

function chunkProjects(projects = []) {
  const left = [];
  const right = [];
  projects.forEach((project, index) => {
    (index % 2 === 0 ? left : right).push(project);
  });
  return [left, right];
}

function renderProjectCard(project) {
  return `
    <article class="mc-project-card">
      <div class="mc-project-company">${escapeHtml(project.entity || project.name || '')}</div>
      <h3>${escapeHtml(project.name || '')}</h3>
      ${project.description ? `<p class="mc-entry-summary">${escapeHtml(project.description)}</p>` : ''}
      ${renderHighlights(project.highlights, true)}
    </article>
  `;
}

function renderProjects(projects = []) {
  if (!Array.isArray(projects) || projects.length === 0) return '';
  const [left, right] = chunkProjects(projects);
  return `
    <section class="mc-section">
      <div class="mc-section-grid">
        <div class="mc-section-side mc-section-side-stack">
          <h2>项目经历</h2>
          <div class="mc-side-items">
            ${projects.map((project) => `
              <div class="mc-side-item mc-side-item-project">
                <div class="mc-side-item-title">${escapeHtml(project.entity || project.name || '')}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="mc-section-main">
          <div class="mc-project-columns">
            <div class="mc-project-column">${left.map(renderProjectCard).join('')}</div>
            <div class="mc-project-column">${right.map(renderProjectCard).join('')}</div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderEducation(education = []) {
  if (!Array.isArray(education) || education.length === 0) return '';
  return education.map((item) => {
    const degree = [item.studyType, item.area].filter(Boolean).join('｜');
    return `
      <div class="mc-inline-item">
        <span class="mc-inline-title">${escapeHtml(item.institution || '')}</span>
        ${degree ? `<span>${escapeHtml(degree)}</span>` : ''}
        ${(item.startDate || item.endDate) ? `<span>${escapeHtml(formatDateRange(item.startDate, item.endDate))}</span>` : ''}
      </div>
    `;
  }).join('');
}

function renderSkills(skills = [], languages = [], awards = []) {
  const skillKeywords = skills.flatMap((item) => Array.isArray(item.keywords) ? item.keywords : []).filter(Boolean);
  const skillNames = skills.map((item) => item.name).filter(Boolean);
  const languageList = languages.map((item) => [item.language, item.fluency].filter(Boolean).join(' ')).filter(Boolean);
  const awardList = awards.map((item) => [item.title, item.awarder].filter(Boolean).join(' - ')).filter(Boolean);
  const rows = [
    skillNames.concat(skillKeywords).join('、'),
    languageList.join('、'),
    awardList.join('、'),
  ].filter(Boolean);
  if (rows.length === 0) return '';

  return `
    <section class="mc-section mc-section-last">
      <div class="mc-section-grid">
        <div class="mc-section-side">
          <h2>技能 · 奖项</h2>
        </div>
        <div class="mc-section-main mc-tags-block">
          ${rows.map((row) => `<p>${escapeHtml(row)}</p>`).join('')}
        </div>
      </div>
    </section>
  `;
}

export function render(resume = {}) {
  const { basics = {}, work = [], projects = [], education = [], skills = [], languages = [], awards = [] } = resume;
  const location = basics.location?.city || '';

  const topMeta = [
    basics.label,
    basics.summaryTagline,
    basics.birthDate ? `${formatDate(basics.birthDate)}` : '',
    basics.gender,
  ].filter(Boolean);

  return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(basics.name || '简历')}</title>
    <style>
      :root {
        color-scheme: light;
        --ink: #2a2f33;
        --muted: #66727f;
        --line: #d8e1e8;
        --accent: #0b6b78;
        --accent-soft: #eaf5f7;
        --paper: #ffffff;
        --page: #f4f6f8;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: var(--page);
        color: var(--ink);
        font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Inter, sans-serif;
      }
      .mc-page {
        width: 1100px;
        margin: 36px auto;
        padding: 36px 48px 42px;
        background: var(--paper);
        box-shadow: 0 8px 36px rgba(15, 23, 42, 0.08);
      }
      .mc-header {
        display: grid;
        grid-template-columns: 140px 1fr 220px;
        gap: 28px;
        align-items: start;
      }
      .mc-photo img {
        width: 108px;
        height: 140px;
        object-fit: cover;
        border-radius: 2px;
        display: block;
        background: #eef3f6;
      }
      .mc-name {
        margin: 0 0 10px;
        color: var(--accent);
        font-size: 46px;
        line-height: 1.05;
        font-weight: 800;
        letter-spacing: -0.03em;
      }
      .mc-meta-row,
      .mc-meta-row-secondary {
        display: flex;
        flex-wrap: wrap;
        gap: 0;
      }
      .mc-meta-item {
        display: inline-flex;
        align-items: center;
        margin: 0 18px 8px 0;
        padding-right: 18px;
        border-right: 1px solid #b8c5cf;
        font-size: 15px;
        line-height: 1.4;
      }
      .mc-meta-item:last-child { border-right: 0; }
      .mc-meta-label {
        margin-right: 6px;
        color: var(--muted);
      }
      .mc-meta-value { font-weight: 500; }
      .mc-contact {
        padding-top: 10px;
      }
      .mc-contact-item {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
        font-size: 14px;
        color: #334155;
      }
      .mc-contact-item a {
        color: inherit;
        text-decoration: none;
      }
      .mc-contact-icon {
        color: #1295c9;
        font-size: 14px;
        width: 16px;
        text-align: center;
      }
      .mc-summary {
        margin-top: 12px;
        padding-bottom: 22px;
        border-bottom: 1.5px solid #2b3942;
      }
      .mc-summary p {
        margin: 0;
        color: var(--accent);
        font-size: 15px;
        line-height: 1.9;
        font-weight: 500;
      }
      .mc-section {
        padding-top: 18px;
      }
      .mc-section-last {
        padding-top: 12px;
      }
      .mc-section-grid {
        display: grid;
        grid-template-columns: 160px 1fr;
        gap: 14px;
      }
      .mc-section-side {
        padding-right: 10px;
        text-align: center;
      }
      .mc-section-side-stack {
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .mc-section-side h2 {
        margin: 0;
        color: var(--accent);
        font-size: 21px;
        line-height: 1.3;
        font-weight: 800;
      }
      .mc-side-items {
        width: 100%;
      }
      .mc-side-item {
        display: flex;
        min-height: 18px;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        text-align: center;
      }
      .mc-side-item-work:first-child,
      .mc-side-item-project:first-child {
        margin-top: 8px;
      }
      .mc-side-item-title {
        color: var(--accent);
        font-size: 16px;
        line-height: 1.35;
        font-weight: 800;
      }
      .mc-side-item-date {
        margin-top: 8px;
        color: #3f4852;
        font-size: 13px;
        line-height: 1.5;
      }
      .mc-entry {
        margin-bottom: 18px;
      }
      .mc-entry-company {
        margin-bottom: 8px;
        color: var(--accent);
        font-size: 16px;
        font-weight: 800;
      }
      .mc-entry-body-work > .mc-entry-company {
        display: none;
      }
      .mc-entry-body h3 {
        margin: 0 0 8px;
        font-size: 16px;
        line-height: 1.5;
        font-weight: 800;
      }
      .mc-entry-summary,
      .mc-list li,
      .mc-tags-block p,
      .mc-inline-item {
        font-size: 14px;
        line-height: 1.75;
      }
      .mc-entry-summary {
        margin: 0 0 6px;
      }
      .mc-list,
      .mc-list ol {
        margin: 0;
        padding-left: 22px;
      }
      .mc-list li + li { margin-top: 2px; }
      .mc-project-columns {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 28px;
      }
      .mc-project-card {
        margin-bottom: 18px;
      }
      .mc-project-column .mc-project-card:last-child,
      .mc-section-main > .mc-entry:last-child {
        margin-bottom: 0;
      }
      .mc-project-company {
        margin-bottom: 6px;
        color: var(--accent);
        font-size: 15px;
        font-weight: 800;
      }
      .mc-project-card h3 {
        margin: 0 0 8px;
        font-size: 16px;
        font-weight: 800;
      }
      .mc-inline-item span + span::before {
        content: '｜';
        color: #9aa5b1;
        margin: 0 8px;
      }
      .mc-inline-title {
        color: var(--accent);
        font-weight: 700;
      }
      @media print {
        body { background: #fff; }
        .mc-page {
          margin: 0;
          width: auto;
          box-shadow: none;
        }
      }
    </style>
  </head>
  <body>
    <div class="mc-page">
      <header class="mc-header">
        <div class="mc-photo">
          ${basics.image ? `<img src="${escapeHtml(basics.image)}" alt="${escapeHtml(basics.name || '头像')}" />` : ''}
        </div>
        <div>
          <h1 class="mc-name">${escapeHtml(basics.name || '')}</h1>
          <div class="mc-meta-row">
            ${renderMetaItem('', topMeta[0] || '')}
            ${renderMetaItem('', basics.workYears || '8 年工作经验')}
            ${renderMetaItem('', basics.birthDate ? `${formatDate(basics.birthDate)}` : '')}
            ${renderMetaItem('', basics.gender || '')}
          </div>
          <div class="mc-meta-row-secondary">
            ${renderMetaItem('', education[0]?.studyType || '')}
            ${renderMetaItem('', education[0]?.institution || '')}
            ${renderMetaItem('', education[0] ? `${education[0].area || ''} ${formatDateRange(education[0].startDate, education[0].endDate)}`.trim() : '')}
          </div>
          ${renderSummary(basics.summary)}
        </div>
        <div class="mc-contact">
          ${renderContactLine('⌖', location)}
          ${renderContactLine('☎', basics.phone)}
          ${renderContactLine('✉', basics.email, `mailto:${basics.email || ''}`)}
          ${basics.url ? renderContactLine('⌘', basics.url.replace(/^https?:\/\//, ''), basics.url) : ''}
        </div>
      </header>
      ${renderWork(work)}
      ${renderProjects(projects)}
      ${education.length ? `
        <section class="mc-section">
          <div class="mc-section-grid">
            <div class="mc-section-side"><h2>教育经历</h2></div>
            <div class="mc-section-main">${renderEducation(education)}</div>
          </div>
        </section>
      ` : ''}
      ${renderSkills(skills, languages, awards)}
    </div>
  </body>
</html>`;
}

const modernCnCardTheme = { render };

export default modernCnCardTheme;
