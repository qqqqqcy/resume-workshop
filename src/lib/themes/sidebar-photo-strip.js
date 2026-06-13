const escapeHtml = (value) => {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const formatMonth = (raw) => {
  if (!raw) return '';
  const match = /^(\d{4})-(\d{2})/.exec(raw);
  if (!match) return raw;
  const year = match[1];
  const monthIndex = Number.parseInt(match[2], 10) - 1;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  if (monthIndex < 0 || monthIndex > 11) return year;
  return `${months[monthIndex]} ${year}`;
};

const formatYearMonth = (raw) => {
  if (!raw) return '';
  const match = /^(\d{4})[-.](\d{1,2})/.exec(raw);
  if (!match) return raw;
  return `${match[1]}.${match[2].padStart(2, '0')}`;
};

const formatDateRange = (startDate, endDate) => {
  const start = formatMonth(startDate);
  const end = endDate ? formatMonth(endDate) : 'Present';
  if (!start && !end) return '';
  if (!start) return end;
  return `${start} \u2014 ${end}`;
};

const renderSidebarText = (text, extraStyle) => {
  const style = extraStyle ? ` style="${extraStyle}"` : '';
  return `<div class="sps-sidebar-text"${style}>${text}</div>`;
};

const renderSkillTags = (keywords = []) =>
  keywords
    .map((keyword) => `<span class="sps-skill-tag">${escapeHtml(keyword)}</span>`)
    .join('');

const renderHighlights = (highlights = []) => {
  if (!highlights.length) return '';
  const items = highlights
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');
  return `<ul class="sps-highlights">${items}</ul>`;
};

const renderWorkItem = (job) => {
  const dateRange = formatDateRange(job.startDate, job.endDate);
  return `
    <div class="sps-work-item">
      <div class="sps-work-header">
        <h3 class="sps-position">${escapeHtml(job.position || '')}</h3>
        ${job.name ? `<div class="sps-company">${escapeHtml(job.name)}</div>` : ''}
        ${dateRange ? `<div class="sps-date-text">${escapeHtml(dateRange)}</div>` : ''}
      </div>
      ${job.summary ? `<p class="sps-work-summary">${escapeHtml(job.summary)}</p>` : ''}
      ${renderHighlights(job.highlights)}
    </div>
  `;
};

const renderProjectItem = (project) => {
  const dateRange = formatDateRange(project.startDate, project.endDate);
  return `
    <div class="sps-work-item">
      <h3 class="sps-position">${escapeHtml(project.name || '')}</h3>
      ${dateRange ? `<div class="sps-date-text">${escapeHtml(dateRange)}</div>` : ''}
      ${project.description ? `<p class="sps-work-summary">${escapeHtml(project.description)}</p>` : ''}
      ${renderHighlights(project.highlights)}
    </div>
  `;
};

const renderEducationItem = (edu) => {
  const dateRange = formatDateRange(edu.startDate, edu.endDate);
  const degreeText = [edu.studyType, edu.area].filter(Boolean).join(' in ');
  const scoreText = edu.score ? ` \u2022 ${edu.score}` : '';
  return `
    <div class="sps-education-item">
      <h3 class="sps-institution">${escapeHtml(edu.institution || '')}</h3>
      ${
        degreeText
          ? `<div class="sps-degree">${escapeHtml(degreeText)}${escapeHtml(scoreText)}</div>`
          : ''
      }
      ${dateRange ? `<div class="sps-education-date">${escapeHtml(dateRange)}</div>` : ''}
    </div>
  `;
};

const renderAwardItem = (award) => `
  <div class="sps-education-item">
    <h3 class="sps-institution">${escapeHtml(award.title || '')}</h3>
    ${award.awarder ? `<div class="sps-degree">Awarded by ${escapeHtml(award.awarder)}</div>` : ''}
    ${award.date ? `<div class="sps-education-date">${escapeHtml(award.date)}</div>` : ''}
    ${award.summary ? `<p class="sps-work-summary">${escapeHtml(award.summary)}</p>` : ''}
  </div>
`;

const renderPublicationItem = (pub) => `
  <div class="sps-education-item">
    <h3 class="sps-institution">${escapeHtml(pub.name || '')}</h3>
    ${pub.publisher ? `<div class="sps-degree">Published by ${escapeHtml(pub.publisher)}</div>` : ''}
    ${pub.releaseDate ? `<div class="sps-education-date">${escapeHtml(pub.releaseDate)}</div>` : ''}
    ${pub.summary ? `<p class="sps-work-summary">${escapeHtml(pub.summary)}</p>` : ''}
  </div>
`;

const renderReferenceItem = (ref) => `
  <div class="sps-education-item">
    <h3 class="sps-institution">${escapeHtml(ref.name || '')}</h3>
    ${ref.reference ? `<p class="sps-work-summary">${escapeHtml(ref.reference)}</p>` : ''}
  </div>
`;

const renderVolunteerItem = (vol) => {
  const dateRange = formatDateRange(vol.startDate, vol.endDate);
  return `
    <div class="sps-work-item">
      <div class="sps-work-header">
        <h3 class="sps-position">${escapeHtml(vol.position || '')}</h3>
        ${vol.organization ? `<div class="sps-company">${escapeHtml(vol.organization)}</div>` : ''}
        ${dateRange ? `<div class="sps-date-text">${escapeHtml(dateRange)}</div>` : ''}
      </div>
      ${vol.summary ? `<p class="sps-work-summary">${escapeHtml(vol.summary)}</p>` : ''}
      ${renderHighlights(vol.highlights)}
    </div>
  `;
};

const renderSection = (title, body) => {
  if (!body) return '';
  return `
    <section class="sps-section">
      <h2 class="sps-section-title">${escapeHtml(title)}</h2>
      ${body}
    </section>
  `;
};

const renderProfileLinks = (profiles = []) =>
  profiles
    .filter((profile) => profile && (profile.url || profile.username))
    .map((profile) => {
      const label = profile.network || profile.username || profile.url;
      const href = profile.url || '#';
      return renderSidebarText(
        `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`,
      );
    })
    .join('');

export function render(resume) {
  const {
    basics = {},
    work = [],
    education = [],
    skills = [],
    projects = [],
    volunteer = [],
    awards = [],
    publications = [],
    languages = [],
    interests = [],
    references = [],
  } = resume || {};

  const location = basics.location || {};
  const hasContact =
    basics.email ||
    basics.phone ||
    basics.birthDate ||
    basics.gender ||
    basics.url ||
    location.city ||
    (basics.profiles && basics.profiles.length > 0);

  const sidebarBlocks = [];

  if (basics.image) {
    sidebarBlocks.push(`
      <div class="sps-profile-photo">
        <img src="${escapeHtml(basics.image)}" alt="${escapeHtml(basics.name || 'Profile')}" />
      </div>
    `);
  }

  sidebarBlocks.push(`
    <div>
      <h1 class="sps-sidebar-name">${escapeHtml(basics.name || '')}</h1>
      ${basics.label ? `<div class="sps-sidebar-label">${escapeHtml(basics.label)}</div>` : ''}
    </div>
  `);

  if (hasContact) {
    const contactPieces = [];
    if (basics.email) {
      contactPieces.push(
        renderSidebarText(
          `<a href="mailto:${escapeHtml(basics.email)}">${escapeHtml(basics.email)}</a>`,
        ),
      );
    }
    if (basics.phone) {
      contactPieces.push(renderSidebarText(escapeHtml(basics.phone)));
    }
    if (basics.birthDate) {
      contactPieces.push(renderSidebarText(`出生年月：${escapeHtml(formatYearMonth(basics.birthDate))}`));
    }
    if (basics.gender) {
      contactPieces.push(renderSidebarText(`性别：${escapeHtml(basics.gender)}`));
    }
    if (basics.url) {
      const display = basics.url.replace(/^https?:\/\//, '');
      contactPieces.push(
        renderSidebarText(
          `<a href="${escapeHtml(basics.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(display)}</a>`,
        ),
      );
    }
    if (location.city) {
      const region = location.region ? `, ${location.region}` : '';
      contactPieces.push(renderSidebarText(escapeHtml(`${location.city}${region}`)));
    }
    contactPieces.push(renderProfileLinks(basics.profiles));
    sidebarBlocks.push(`
      <div class="sps-sidebar-section">
        <h2 class="sps-sidebar-section-title">Contact</h2>
        ${contactPieces.join('')}
      </div>
    `);
  }

  if (skills.length) {
    const body = skills
      .map(
        (skill) => `
          <div class="sps-skill-block">
            ${renderSidebarText(escapeHtml(skill.name || ''), 'font-weight:600;margin-bottom:8px;')}
            <div>${renderSkillTags(skill.keywords)}</div>
          </div>
        `,
      )
      .join('');
    sidebarBlocks.push(`
      <div class="sps-sidebar-section">
        <h2 class="sps-sidebar-section-title">Skills</h2>
        ${body}
      </div>
    `);
  }

  if (languages.length) {
    const body = languages
      .map((lang) =>
        renderSidebarText(
          `<strong>${escapeHtml(lang.language || '')}</strong>${
            lang.fluency ? ` <span>\u2022 ${escapeHtml(lang.fluency)}</span>` : ''
          }`,
        ),
      )
      .join('');
    sidebarBlocks.push(`
      <div class="sps-sidebar-section">
        <h2 class="sps-sidebar-section-title">Languages</h2>
        ${body}
      </div>
    `);
  }

  if (interests.length) {
    const body = interests
      .map((interest) => {
        const keywords =
          interest.keywords && interest.keywords.length
            ? renderSidebarText(escapeHtml(interest.keywords.join(', ')), 'font-size:12px;margin-top:4px;')
            : '';
        return `
          <div class="sps-interest-block">
            ${renderSidebarText(escapeHtml(interest.name || ''), 'font-weight:600;')}
            ${keywords}
          </div>
        `;
      })
      .join('');
    sidebarBlocks.push(`
      <div class="sps-sidebar-section">
        <h2 class="sps-sidebar-section-title">Interests</h2>
        ${body}
      </div>
    `);
  }

  const mainBlocks = [];
  if (basics.summary) {
    mainBlocks.push(`
      <section class="sps-section">
        <p class="sps-summary">${escapeHtml(basics.summary)}</p>
      </section>
    `);
  }
  if (work.length) {
    mainBlocks.push(renderSection('Experience', work.map(renderWorkItem).join('')));
  }
  if (projects.length) {
    mainBlocks.push(renderSection('Projects', projects.map(renderProjectItem).join('')));
  }
  if (education.length) {
    mainBlocks.push(renderSection('Education', education.map(renderEducationItem).join('')));
  }
  if (volunteer.length) {
    mainBlocks.push(renderSection('Volunteer', volunteer.map(renderVolunteerItem).join('')));
  }
  if (awards.length) {
    mainBlocks.push(renderSection('Awards', awards.map(renderAwardItem).join('')));
  }
  if (publications.length) {
    mainBlocks.push(renderSection('Publications', publications.map(renderPublicationItem).join('')));
  }
  if (references.length) {
    mainBlocks.push(renderSection('References', references.map(renderReferenceItem).join('')));
  }

  const styles = `
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #f9fafb;
      font-family: 'DM Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #111827;
    }
    .sps-layout {
      display: flex;
      min-height: 100vh;
    }
    .sps-sidebar {
      width: 28%;
      background: #111827;
      color: #f9fafb;
      padding: 50px 30px;
      display: flex;
      flex-direction: column;
      gap: 32px;
    }
    .sps-main {
      flex: 1;
      padding: 50px 60px;
      background: #fff;
    }
    .sps-profile-photo {
      width: 100%;
      aspect-ratio: 3 / 4;
      overflow: hidden;
      border-radius: 4px;
      margin-bottom: 8px;
    }
    .sps-profile-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      filter: grayscale(100%);
    }
    .sps-sidebar-name {
      font-size: 26px;
      font-weight: 600;
      color: #f9fafb;
      margin: 0 0 6px 0;
      letter-spacing: -0.3px;
      line-height: 1.2;
    }
    .sps-sidebar-label {
      font-size: 14px;
      color: #9ca3af;
      margin-bottom: 20px;
      font-weight: 400;
      letter-spacing: 0.3px;
    }
    .sps-sidebar-section {
      margin-bottom: 24px;
    }
    .sps-sidebar-section-title {
      font-size: 13px;
      font-weight: 600;
      color: #f9fafb;
      margin: 0 0 12px 0;
      text-transform: uppercase;
      letter-spacing: 0.8px;
    }
    .sps-sidebar-text {
      font-size: 13px;
      line-height: 1.6;
      color: #d1d5db;
      margin: 6px 0;
      word-break: break-word;
    }
    .sps-sidebar-text a {
      color: #d1d5db;
      text-decoration: none;
    }
    .sps-sidebar-text a:hover {
      color: #f9fafb;
    }
    .sps-skill-block,
    .sps-interest-block {
      margin-bottom: 16px;
    }
    .sps-skill-tag {
      display: inline-block;
      padding: 4px 10px;
      background: rgba(249, 250, 251, 0.1);
      border-radius: 3px;
      font-size: 12px;
      margin: 4px 4px 4px 0;
      color: #e5e7eb;
      font-weight: 400;
    }
    .sps-section {
      margin-bottom: 32px;
    }
    .sps-section-title {
      font-size: 22px;
      font-weight: 600;
      color: #111827;
      margin: 0 0 28px 0;
      padding-bottom: 12px;
      border-bottom: 2px solid #e5e7eb;
      letter-spacing: -0.3px;
    }
    .sps-summary {
      font-size: 15px;
      line-height: 1.7;
      color: #1f2937;
      margin: 0 0 40px 0;
    }
    .sps-work-item {
      margin-bottom: 36px;
    }
    .sps-work-header {
      margin-bottom: 12px;
    }
    .sps-position {
      font-size: 17px;
      font-weight: 600;
      color: #111827;
      margin: 0 0 6px 0;
    }
    .sps-company {
      font-size: 15px;
      color: #4b5563;
      font-weight: 500;
      margin-bottom: 4px;
    }
    .sps-date-text {
      font-size: 13px;
      color: #6b7280;
      font-weight: 400;
      letter-spacing: 0.2px;
    }
    .sps-work-summary {
      margin: 12px 0;
      color: #374151;
      line-height: 1.7;
      font-size: 14px;
    }
    .sps-highlights {
      margin: 12px 0 0 0;
      padding-left: 20px;
      list-style-type: disc;
    }
    .sps-highlights li {
      margin: 6px 0;
      color: #4b5563;
      line-height: 1.7;
      font-size: 14px;
      padding-left: 4px;
    }
    .sps-education-item {
      margin-bottom: 28px;
    }
    .sps-institution {
      font-size: 16px;
      font-weight: 600;
      color: #111827;
      margin: 0 0 6px 0;
    }
    .sps-degree {
      font-size: 14px;
      color: #4b5563;
      margin-bottom: 4px;
      line-height: 1.5;
    }
    .sps-education-date {
      font-size: 13px;
      color: #6b7280;
    }
    @media (max-width: 768px) {
      .sps-layout { flex-direction: column; }
      .sps-sidebar { width: 100%; padding: 30px 20px; }
      .sps-main { padding: 30px 20px; }
      .sps-profile-photo { max-width: 200px; margin: 0 auto 16px; }
    }
    @media print {
      body { background: #fff; }
      @page { margin: 0.5in; }
    }
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(basics.name || 'Resume')} - Resume</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
    rel="stylesheet"
  />
  <style>${styles}</style>
</head>
<body>
  <div class="sps-layout">
    <aside class="sps-sidebar">
      ${sidebarBlocks.join('')}
    </aside>
    <main class="sps-main">
      ${mainBlocks.join('')}
    </main>
  </div>
</body>
</html>`;
}

const sidebarPhotoStripTheme = { render };

export default sidebarPhotoStripTheme;
