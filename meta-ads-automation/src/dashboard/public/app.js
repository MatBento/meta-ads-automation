/**
 * Meta Ads Automation - Frontend
 * Dashboard + Analise de Area + Central de Gerenciamento + Criativos + Relatorios
 */

let currentPeriod = 'last_7d';
let charts = {};
let automationActive = false;
let personas = [];
let creatives = [];
let campaignConfigs = [];
let selectedCities = [];
let selectedInterests = [];
let editingCampaignId = null;

// ====== INIT ======

document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupPeriodButtons();
  setupAnalisePeriodButtons();
  setupUploadZone();
  setupCharCounters();
  setupCampaignForm();
  loadAutomationStatus();
  loadConfig();
  loadPersonas();
  loadCreatives();
  loadDashboard();
  loadTokenStatus();
  loadTokenInspect();
  loadTokenHistory();
  loadReports();
  loadCampaignConfigs();
});

// ====== TABS ======

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });
}

// ====== DASHBOARD TAB ======

var selectedMetric = 'reach';
var lastChartData = {};
var lastMetricsData = {};
var mainChart = null;

// Metric display config: label, color, format function
var METRIC_CONFIG = {
  reach:              { label: 'Alcance',               format: function(v) { return formatNumber(v); } },
  frequency:          { label: 'Frequencia',            format: function(v) { return v.toFixed(1); } },
  cpa:                { label: 'Custo por Resultado',   format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
  budget:             { label: 'Orcamento',             format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
  spend:              { label: 'Valor Utilizado',       format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
  impressions:        { label: 'Impressoes',            format: function(v) { return formatNumber(v); } },
  cpm:                { label: 'CPM',                   format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
  link_clicks:        { label: 'Cliques no Link',       format: function(v) { return formatNumber(v); } },
  cpc:                { label: 'CPC',                   format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
  ctr:                { label: 'CTR',                   format: function(v) { return v.toFixed(2) + '%'; } },
  clicks:             { label: 'Cliques Totais',        format: function(v) { return formatNumber(v); } },
  page_views:         { label: 'Visualizacoes na Pagina', format: function(v) { return formatNumber(v); } },
  cost_per_page_view: { label: 'Custo por Visualizacao',  format: function(v) { return 'R$ ' + (v / 100).toFixed(2); } },
};

function setupPeriodButtons() {
  document.querySelectorAll('#tab-dashboard .period-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('#tab-dashboard .period-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentPeriod = btn.dataset.period;
      updateDatePickerVisibility();
      applyDateFilter();
    });
  });

  // Set default dates
  var today = new Date();
  var todayStr = today.toISOString().split('T')[0];
  var pickDate = document.getElementById('pick-date');
  if (pickDate) pickDate.value = todayStr;

  var weekAgo = new Date(today); weekAgo.setDate(today.getDate() - 6);
  var pickWeekStart = document.getElementById('pick-week-start');
  var pickWeekEnd = document.getElementById('pick-week-end');
  if (pickWeekStart) pickWeekStart.value = weekAgo.toISOString().split('T')[0];
  if (pickWeekEnd) pickWeekEnd.value = todayStr;

  var pickMonth = document.getElementById('pick-month');
  if (pickMonth) pickMonth.value = todayStr.substring(0, 7);
}

function setupAnalisePeriodButtons() {
  document.querySelectorAll('.analise-period').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.analise-period').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      loadAnalise(btn.dataset.period);
    });
  });
}

function updateDatePickerVisibility() {
  var daily = document.getElementById('date-daily');
  var weekly = document.getElementById('date-weekly');
  var monthly = document.getElementById('date-monthly');
  if (daily) daily.style.display = currentPeriod === 'daily' ? 'flex' : 'none';
  if (weekly) weekly.style.display = currentPeriod === 'weekly' ? 'flex' : 'none';
  if (monthly) monthly.style.display = currentPeriod === 'monthly' ? 'flex' : 'none';
}

function getDateRange() {
  var today = new Date();
  var todayStr = today.toISOString().split('T')[0];

  if (currentPeriod === 'daily') {
    var pickDate = document.getElementById('pick-date');
    var dateVal = pickDate ? pickDate.value : todayStr;
    return { since: dateVal, until: dateVal };
  } else if (currentPeriod === 'weekly') {
    var pickStart = document.getElementById('pick-week-start');
    var pickEnd = document.getElementById('pick-week-end');
    var weekAgo = new Date(today); weekAgo.setDate(today.getDate() - 6);
    return {
      since: pickStart ? pickStart.value : weekAgo.toISOString().split('T')[0],
      until: pickEnd ? pickEnd.value : todayStr,
    };
  } else if (currentPeriod === 'monthly') {
    var pickMonth = document.getElementById('pick-month');
    var monthVal = pickMonth ? pickMonth.value : todayStr.substring(0, 7);
    var start = monthVal + '-01';
    var endDate = new Date(parseInt(monthVal.split('-')[0]), parseInt(monthVal.split('-')[1]), 0);
    return { since: start, until: endDate.toISOString().split('T')[0] };
  } else {
    // fallback: last 7 days
    var d = new Date(today); d.setDate(today.getDate() - 6);
    return { since: d.toISOString().split('T')[0], until: todayStr };
  }
}

function applyDateFilter() {
  loadDashboard();
}

async function loadDashboard() {
  await Promise.all([loadMetrics(), loadChartData(), loadCampaignSummary(), loadPendingActions(), loadAnalise()]);
}

async function loadMetrics() {
  try {
    var range = getDateRange();
    var res = await fetch('/api/metrics?period=daily&since=' + range.since + '&until=' + range.until);
    var data = await res.json();
    if (data.error) { showEmptyKpis(); return; }
    var m = data.metrics;
    lastMetricsData = m;

    setText('kpi-reach', formatNumber(m.reach || 0));
    setText('kpi-frequency', (m.frequency || 0).toFixed(1));
    setText('kpi-cpa', 'R$ ' + ((m.cpa || 0) / 100).toFixed(2));
    setText('kpi-budget', 'R$ ' + ((m.budget || m.spend || 0) / 100).toFixed(2));
    setText('kpi-spend', 'R$ ' + ((m.spend || 0) / 100).toFixed(2));
    setText('kpi-impressions', formatNumber(m.impressions || 0));
    setText('kpi-cpm', 'R$ ' + ((m.cpm || 0) / 100).toFixed(2));
    setText('kpi-link-clicks', formatNumber(m.link_clicks || m.clicks || 0));
    setText('kpi-cpc', 'R$ ' + ((m.cpc || 0) / 100).toFixed(2));
    setText('kpi-ctr', (m.ctr || 0).toFixed(2) + '%');
    setText('kpi-clicks', formatNumber(m.clicks || 0));
    setText('kpi-page-views', formatNumber(m.page_views || 0));
    setText('kpi-cost-per-view', 'R$ ' + ((m.cost_per_page_view || 0) / 100).toFixed(2));
  } catch (err) {
    showEmptyKpis();
    console.error('Erro metricas:', err);
  }
}

function showEmptyKpis() {
  var ids = ['kpi-reach','kpi-frequency','kpi-cpa','kpi-budget','kpi-spend','kpi-impressions',
    'kpi-cpm','kpi-link-clicks','kpi-cpc','kpi-ctr','kpi-clicks','kpi-page-views','kpi-cost-per-view'];
  ids.forEach(function(id) { setText(id, '--'); });
}

async function loadChartData() {
  try {
    var range = getDateRange();
    var res = await fetch('/api/chart-data?since=' + range.since + '&until=' + range.until);
    var data = await res.json();
    lastChartData = data;
    renderSelectedChart();
  } catch (err) {
    lastChartData = {};
    renderSelectedChart();
    console.error('Erro graficos:', err);
  }
}

function selectKpi(el) {
  document.querySelectorAll('.kpi-card.clickable').forEach(function(c) { c.classList.remove('selected'); });
  el.classList.add('selected');
  selectedMetric = el.dataset.metric;
  renderSelectedChart();
}

function renderSelectedChart() {
  var data = lastChartData;
  var metric = selectedMetric;
  var cfg = METRIC_CONFIG[metric] || { label: metric, format: function(v) { return v; } };
  var card = document.querySelector('.kpi-card[data-metric="' + metric + '"]');
  var color = card ? card.dataset.color : '#4f8cff';

  setText('chart-title', cfg.label);

  var labels = (data.labels || []).map(function(l) { return l.length > 5 ? l.substring(5) : l; });
  var values = data[metric] || data.spend || [];

  var ctx = document.getElementById('chart-main');
  if (!ctx) return;
  if (mainChart) mainChart.destroy();

  if (!labels.length) {
    labels = ['Sem dados'];
    values = [0];
  }

  mainChart = new Chart(ctx.getContext('2d'), {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: cfg.label,
        data: values,
        borderColor: color,
        backgroundColor: color + '20',
        fill: true,
        tension: 0.3,
        pointRadius: 5,
        pointBackgroundColor: color,
        pointHoverRadius: 7,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(context) {
              return cfg.label + ': ' + cfg.format(context.raw);
            }
          }
        }
      },
      scales: {
        x: { grid: { color: '#2d3148' }, ticks: { color: '#9aa0b2', font: { size: 11 } } },
        y: { grid: { color: '#2d3148' }, ticks: { color: '#9aa0b2', font: { size: 11 } } },
      },
    },
  });
}

async function loadCampaignSummary() {
  try {
    var range = getDateRange();
    var res = await fetch('/api/campaigns?since=' + range.since + '&until=' + range.until);
    var data = await res.json();
    var container = document.getElementById('campaigns-summary');
    var campaigns = Array.isArray(data) ? data : (data.campaigns || []);

    if (campaigns.length === 0) {
      container.innerHTML = '<p class="empty-state">Nenhuma campanha com dados no periodo selecionado</p>';
      return;
    }

    container.innerHTML = campaigns.map(function(c) {
      var cls = c.classification || 'attention';
      var statusLabel = cls === 'excellent' ? 'Excelente' : cls === 'good' ? 'Bom' : cls === 'attention' ? 'Atencao' : 'Critico';
      return '<div class="campaign-summary-card">' +
        '<div class="campaign-summary-header">' +
          '<h4>' + (c.adName || c.campaignId) + '</h4>' +
          '<span class="badge badge-' + cls + '">' + statusLabel + '</span>' +
        '</div>' +
        '<div class="campaign-summary-metrics">' +
          '<div class="summary-metric"><span class="summary-metric-label">Gasto</span><span class="summary-metric-value">R$ ' + ((c.spend || 0) / 100).toFixed(2) + '</span></div>' +
          '<div class="summary-metric"><span class="summary-metric-label">Impressoes</span><span class="summary-metric-value">' + formatNumber(c.impressions || 0) + '</span></div>' +
          '<div class="summary-metric"><span class="summary-metric-label">Alcance</span><span class="summary-metric-value">' + formatNumber(c.reach || 0) + '</span></div>' +
          '<div class="summary-metric"><span class="summary-metric-label">CTR</span><span class="summary-metric-value">' + (c.ctr || 0).toFixed(2) + '%</span></div>' +
          '<div class="summary-metric"><span class="summary-metric-label">CPA</span><span class="summary-metric-value">R$ ' + ((c.cpa || 0) / 100).toFixed(2) + '</span></div>' +
          '<div class="summary-metric"><span class="summary-metric-label">ROAS</span><span class="summary-metric-value">' + (c.roas || 0).toFixed(2) + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (err) {
    var container = document.getElementById('campaigns-summary');
    if (container) container.innerHTML = '<p class="empty-state">Nenhuma campanha com dados no periodo</p>';
    console.error('Erro campanhas:', err);
  }
}

async function loadPendingActions() {
  try {
    const res = await fetch('/api/pending-actions');
    const actions = await res.json();
    const container = document.getElementById('pending-actions');
    if (!Array.isArray(actions) || actions.length === 0) {
      container.innerHTML = '<p class="empty-state">Nenhuma acao pendente</p>';
      return;
    }
    container.innerHTML = actions.map(function(a) {
      return '<div class="action-card">' +
        '<div class="action-info">' +
          '<h4>' + a.ruleName + '</h4>' +
          '<p>' + a.actionDetail + ' | ' + a.reason + '</p>' +
          '<p><small>Alvo: ' + a.targetName + ' | ' + new Date(a.createdAt).toLocaleString('pt-BR') + '</small></p>' +
        '</div>' +
        '<div class="action-buttons">' +
          '<button class="btn-approve" onclick="handleAction(\'' + a.id + '\',\'approve\')">Aprovar</button>' +
          '<button class="btn-reject" onclick="handleAction(\'' + a.id + '\',\'reject\')">Rejeitar</button>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (err) {
    console.error('Erro acoes:', err);
  }
}

async function handleAction(id, type) {
  try {
    await fetch('/api/pending-actions/' + id + '/' + type, { method: 'POST' });
    loadPendingActions();
    loadMetrics();
  } catch (err) {
    console.error('Erro acao:', err);
  }
}

// ====== ANÁLISE DETALHADA (integrada na Dashboard) ======

async function loadAnalise(period) {
  var loading = document.getElementById('analise-loading');
  var content = document.getElementById('analise-content');
  if (!loading || !content) return;

  var analisePeriod = period || 'last_7d';

  loading.style.display = 'block';
  content.innerHTML = '';

  try {
    var res = await fetch('/api/analise?period=' + analisePeriod);
    var data = await res.json();

    loading.style.display = 'none';

    if (data.error) {
      content.innerHTML = '<p class="empty-state">Erro ao carregar: ' + data.error + '</p>';
      return;
    }

    if (!data.campaigns || data.campaigns.length === 0) {
      content.innerHTML = '<p class="empty-state">Nenhuma campanha com dados neste periodo. Certifique-se de que ha campanhas ativas no Meta Ads.</p>';
      return;
    }

    var html = '';

    // Resumo geral
    var periodLabel = currentPeriod === 'last_7d' ? '7 dias' : currentPeriod === 'last_14d' ? '14 dias' : currentPeriod === 'last_30d' ? '30 dias' : 'periodo personalizado';
    html += '<section class="analise-summary">';
    html += '<h3 style="margin-bottom:16px">Resumo do Periodo (' + periodLabel + ')</h3>';
    html += '<div class="kpi-grid" style="margin-bottom:24px">';
    html += '<div class="kpi-card"><span class="kpi-label">Gasto Total</span><span class="kpi-value">R$ ' + (data.totals.spend / 100).toFixed(2) + '</span></div>';
    html += '<div class="kpi-card highlight"><span class="kpi-label">ROAS Medio</span><span class="kpi-value">' + data.totals.roas.toFixed(2) + '</span></div>';
    html += '<div class="kpi-card"><span class="kpi-label">Conversoes</span><span class="kpi-value">' + data.totals.conversions + '</span></div>';
    html += '<div class="kpi-card"><span class="kpi-label">CTR Medio</span><span class="kpi-value">' + data.totals.ctr.toFixed(2) + '%</span></div>';
    html += '</div>';
    html += '</section>';

    // Tabela de campanhas
    html += '<section class="section">';
    html += '<h3>Performance por Campanha</h3>';
    html += '<table><thead><tr>';
    html += '<th>Campanha</th><th>Status</th><th>Gasto</th><th>Impressoes</th><th>CTR</th><th>Conversoes</th><th>CPA</th><th>ROAS</th><th>Frequencia</th>';
    html += '</tr></thead><tbody>';

    for (var i = 0; i < data.campaigns.length; i++) {
      var c = data.campaigns[i];
      var cls = c.classification || 'attention';
      html += '<tr>';
      html += '<td>' + (c.adName || c.campaignId) + '</td>';
      html += '<td><span class="badge badge-' + cls + '">' + cls + '</span></td>';
      html += '<td>R$ ' + (c.spend / 100).toFixed(2) + '</td>';
      html += '<td>' + formatNumber(c.impressions) + '</td>';
      html += '<td>' + c.ctr.toFixed(2) + '%</td>';
      html += '<td>' + c.conversions + '</td>';
      html += '<td>R$ ' + (c.cpa / 100).toFixed(2) + '</td>';
      html += '<td>' + c.roas.toFixed(2) + '</td>';
      html += '<td>' + c.frequency.toFixed(1) + '</td>';
      html += '</tr>';
    }
    html += '</tbody></table>';
    html += '</section>';

    // Top e piores ads
    if (data.topAds && data.topAds.length > 0) {
      html += '<section class="section">';
      html += '<h3 style="color:var(--accent-green)">Top 5 Melhores Ads (por ROAS)</h3>';
      html += '<table><thead><tr><th>Ad</th><th>ROAS</th><th>Gasto</th><th>Conversoes</th><th>CTR</th></tr></thead><tbody>';
      for (var t = 0; t < data.topAds.length; t++) {
        var ad = data.topAds[t];
        html += '<tr><td>' + (ad.adName || ad.adId) + '</td><td>' + ad.roas.toFixed(2) + '</td><td>R$ ' + (ad.spend / 100).toFixed(2) + '</td><td>' + ad.conversions + '</td><td>' + ad.ctr.toFixed(2) + '%</td></tr>';
      }
      html += '</tbody></table>';
      html += '</section>';
    }

    if (data.worstAds && data.worstAds.length > 0) {
      html += '<section class="section">';
      html += '<h3 style="color:var(--accent-red)">5 Piores Ads (por ROAS)</h3>';
      html += '<table><thead><tr><th>Ad</th><th>ROAS</th><th>Gasto</th><th>Conversoes</th><th>CTR</th></tr></thead><tbody>';
      for (var w = 0; w < data.worstAds.length; w++) {
        var ad = data.worstAds[w];
        html += '<tr><td>' + (ad.adName || ad.adId) + '</td><td>' + ad.roas.toFixed(2) + '</td><td>R$ ' + (ad.spend / 100).toFixed(2) + '</td><td>' + ad.conversions + '</td><td>' + ad.ctr.toFixed(2) + '%</td></tr>';
      }
      html += '</tbody></table>';
      html += '</section>';
    }

    // Alertas de fadiga
    if (data.fatigueAlerts && data.fatigueAlerts.length > 0) {
      html += '<section class="section">';
      html += '<h3 style="color:var(--accent-yellow)">Alertas de Fadiga Criativa</h3>';
      for (var f = 0; f < data.fatigueAlerts.length; f++) {
        var alert = data.fatigueAlerts[f];
        html += '<div class="action-card">';
        html += '<div class="action-info">';
        html += '<h4>' + (alert.adName || alert.adId) + '</h4>';
        html += '<p>Frequencia: ' + alert.frequency.toFixed(1) + ' | CTR: ' + alert.ctr.toFixed(2) + '%' + (alert.reason ? ' | ' + alert.reason : '') + '</p>';
        html += '</div>';
        html += '</div>';
      }
      html += '</section>';
    }

    // Recomendacoes
    if (data.recommendations && data.recommendations.length > 0) {
      html += '<section class="section">';
      html += '<h3>Recomendacoes</h3>';
      for (var r = 0; r < data.recommendations.length; r++) {
        var rec = data.recommendations[r];
        var recClass = rec.type === 'critical' ? 'accent-red' : rec.type === 'warning' ? 'accent-yellow' : 'accent-green';
        html += '<div class="action-card">';
        html += '<div class="action-info">';
        html += '<h4 style="color:var(--' + recClass + ')">' + rec.title + '</h4>';
        html += '<p>' + rec.description + '</p>';
        html += '</div>';
        html += '</div>';
      }
      html += '</section>';
    }

    content.innerHTML = html;
  } catch (err) {
    loading.style.display = 'none';
    content.innerHTML = '<p class="empty-state">Erro de conexao. Verifique se o token Meta esta configurado na aba Central.</p>';
    console.error('Erro analise:', err);
  }
}

// ====== AUTOMATION ======

async function loadAutomationStatus() {
  try {
    const res = await fetch('/api/automation/status');
    const state = await res.json();
    automationActive = state.active;
    updateAutomationUI(state);
  } catch (err) {
    console.error('Erro automacao:', err);
  }
}

function updateAutomationUI(state) {
  var btn = document.getElementById('automation-toggle');
  var statusText = document.getElementById('automation-status-text');
  var banner = document.getElementById('automation-banner');
  var bannerText = document.getElementById('banner-text');
  var bannerSince = document.getElementById('banner-since');

  if (state.active) {
    btn.className = 'automation-btn on';
    statusText.textContent = 'ATIVA';
    banner.className = 'automation-banner on';
    bannerText.textContent = 'Automacao ATIVA - Crons operando normalmente.';
    if (state.activatedAt) bannerSince.textContent = 'Desde: ' + new Date(state.activatedAt).toLocaleString('pt-BR');
  } else {
    btn.className = 'automation-btn off';
    statusText.textContent = 'DESATIVADA';
    banner.className = 'automation-banner off';
    bannerText.textContent = 'Automacao DESATIVADA - Nenhum cron sera executado.';
    if (state.deactivatedAt) bannerSince.textContent = 'Desde: ' + new Date(state.deactivatedAt).toLocaleString('pt-BR');
  }
}

async function toggleAutomation() {
  var endpoint = automationActive ? '/api/automation/stop' : '/api/automation/start';
  var action = automationActive ? 'DESATIVAR' : 'ATIVAR';
  if (!confirm('Tem certeza que deseja ' + action + ' a automacao?')) return;
  try {
    var res = await fetch(endpoint, { method: 'POST' });
    var state = await res.json();
    automationActive = state.active;
    updateAutomationUI(state);
  } catch (err) {
    alert('Erro ao alterar automacao.');
  }
}

// ====== TOKEN STATUS ======

async function loadTokenStatus() {
  try {
    var res = await fetch('/api/token-status');
    var data = await res.json();
    var banner = document.getElementById('token-banner');
    var text = document.getElementById('token-text');
    var expires = document.getElementById('token-expires');
    if (!banner) return;

    if (data.valid) {
      var daysLeft = data.daysUntilExpiry;
      if (daysLeft > 14) {
        banner.className = 'token-banner token-ok';
        text.textContent = 'Token valido';
        expires.textContent = 'Expira em ' + daysLeft + ' dias';
      } else if (daysLeft > 3) {
        banner.className = 'token-banner token-warning';
        text.textContent = 'Token expirando em breve!';
        expires.textContent = 'Expira em ' + daysLeft + ' dias - Renove na aba Central';
      } else {
        banner.className = 'token-banner token-danger';
        text.textContent = 'Token expirando!';
        expires.textContent = daysLeft <= 0 ? 'EXPIRADO' : 'Expira em ' + daysLeft + ' dias';
      }
    } else {
      banner.className = 'token-banner token-danger';
      text.textContent = 'Token invalido ou expirado';
      expires.textContent = 'Atualize na aba Central';
    }
  } catch (err) {
    console.error('Erro token status:', err);
  }
}

// ====== CENTRAL TAB - CONFIG ======

async function loadConfig() {
  try {
    var res = await fetch('/api/config');
    var cfg = await res.json();
    document.getElementById('cfg-target-roas').value = cfg.targetRoas || 3.0;
    document.getElementById('cfg-target-cpa').value = (cfg.targetCpa / 100).toFixed(2);
    document.getElementById('cfg-max-frequency').value = cfg.maxFrequency || 3.0;
    document.getElementById('cfg-min-ctr').value = cfg.minCtr || 0.8;
    document.getElementById('cfg-account-id').value = cfg.accountId || '';
    document.getElementById('cfg-page-id').value = cfg.pageId || '';
    document.getElementById('cfg-token').value = cfg.tokenPreview || '';
  } catch (err) {
    console.error('Erro config:', err);
  }
}

async function saveConfig() {
  var status = document.getElementById('config-save-status');
  try {
    var body = {
      targetRoas: parseFloat(document.getElementById('cfg-target-roas').value),
      targetCpa: Math.round(parseFloat(document.getElementById('cfg-target-cpa').value) * 100),
      maxFrequency: parseFloat(document.getElementById('cfg-max-frequency').value),
      minCtr: parseFloat(document.getElementById('cfg-min-ctr').value),
    };
    var res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Salvo com sucesso!';
      status.className = 'save-status success';
    } else {
      status.textContent = 'Erro ao salvar';
      status.className = 'save-status error';
    }
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 3000);
}

async function testConnection() {
  var status = document.getElementById('cred-save-status');
  status.textContent = 'Testando...';
  status.className = 'save-status';
  try {
    var res = await fetch('/api/test-connection');
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Conexao OK! ' + (result.accountName || '');
      status.className = 'save-status success';
      var badge = document.getElementById('cred-status-badge');
      badge.textContent = 'Conectado';
      badge.style.background = 'rgba(52,211,153,0.15)';
      badge.style.color = '#34d399';
    } else {
      status.textContent = 'Falha: ' + result.message;
      status.className = 'save-status error';
    }
  } catch (err) {
    status.textContent = 'Erro de conexao';
    status.className = 'save-status error';
  }
}

async function updateToken() {
  var token = document.getElementById('cfg-token').value;
  if (!token || token.length < 20) {
    alert('Token invalido. Cole o token completo do Graph API Explorer.');
    return;
  }
  var status = document.getElementById('cred-save-status');
  try {
    var res = await fetch('/api/update-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token }),
    });
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Token atualizado!';
      status.className = 'save-status success';
      loadTokenStatus();
    } else {
      status.textContent = 'Erro: ' + result.message;
      status.className = 'save-status error';
    }
  } catch (err) {
    status.textContent = 'Erro ao atualizar';
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 3000);
}

function toggleTokenVisibility() {
  var input = document.getElementById('cfg-token');
  var btn = input.nextElementSibling;
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Ocultar';
  } else {
    input.type = 'password';
    btn.textContent = 'Mostrar';
  }
}

// ====== TOKEN MANAGEMENT ======

async function loadTokenInspect() {
  try {
    var res = await fetch('/api/token/inspect');
    var info = await res.json();
    var badge = document.getElementById('token-auto-badge');
    var typeEl = document.getElementById('token-type-value');
    var validEl = document.getElementById('token-valid-value');
    var expiryEl = document.getElementById('token-expiry-value');
    var scopesEl = document.getElementById('token-scopes-value');

    if (!typeEl) return;

    var typeLabels = {
      'short-lived': 'Curta duração (~1h)',
      'long-lived': 'Longa duração (~60 dias)',
      'page': 'Page Token (permanente)',
      'system-user': 'System User (permanente)',
      'unknown': 'Desconhecido',
    };

    typeEl.textContent = typeLabels[info.type] || info.type;

    if (info.valid) {
      validEl.textContent = 'Válido';
      validEl.style.color = '#4ade80';
    } else {
      validEl.textContent = 'Inválido / Expirado';
      validEl.style.color = '#f87171';
    }

    if (info.daysUntilExpiry === null) {
      expiryEl.textContent = 'Nunca (permanente)';
      expiryEl.style.color = '#4ade80';
      if (badge) { badge.textContent = 'Permanente'; badge.style.background = '#166534'; }
    } else if (info.daysUntilExpiry <= 0) {
      expiryEl.textContent = 'Expirado!';
      expiryEl.style.color = '#f87171';
      if (badge) { badge.textContent = 'Expirado!'; badge.style.background = '#991b1b'; }
    } else if (info.daysUntilExpiry <= 7) {
      expiryEl.textContent = info.daysUntilExpiry + ' dia(s) — Renovação urgente!';
      expiryEl.style.color = '#fbbf24';
      if (badge) { badge.textContent = info.daysUntilExpiry + 'd restantes'; badge.style.background = '#92400e'; }
    } else {
      expiryEl.textContent = info.daysUntilExpiry + ' dias' + (info.expiresAt ? ' (' + new Date(info.expiresAt).toLocaleDateString('pt-BR') + ')' : '');
      expiryEl.style.color = '#4ade80';
      if (badge) { badge.textContent = info.daysUntilExpiry + 'd restantes'; badge.style.background = '#166534'; }
    }

    scopesEl.textContent = info.scopes && info.scopes.length > 0 ? info.scopes.join(', ') : 'Nenhuma';
  } catch (err) {
    console.error('Erro ao inspecionar token:', err);
  }
}

async function loadTokenHistory() {
  try {
    var res = await fetch('/api/token/history');
    var history = await res.json();
    var list = document.getElementById('token-history-list');
    if (!list) return;

    if (!history || history.length === 0) {
      list.innerHTML = '<p class="empty-state">Nenhuma renovação registrada.</p>';
      return;
    }

    // Mostrar últimas 10 entradas, mais recentes primeiro
    var recent = history.slice(-10).reverse();
    list.innerHTML = recent.map(function(entry) {
      var icon = entry.success ? '✅' : '❌';
      var date = new Date(entry.date).toLocaleString('pt-BR');
      var actionLabels = {
        'exchange_long_lived': 'Troca para Long-Lived',
        'get_page_token': 'Page Token Permanente',
        'auto_refresh': 'Renovação Automática',
      };
      var label = actionLabels[entry.action] || entry.action;
      return '<div class="token-history-item">'
        + '<span class="token-history-icon">' + icon + '</span>'
        + '<span class="token-history-date">' + date + '</span>'
        + '<span class="token-history-action">' + label + '</span>'
        + '<span class="token-history-detail">' + entry.details + '</span>'
        + '</div>';
    }).join('');
  } catch (err) {
    console.error('Erro ao carregar historico:', err);
  }
}

async function autoRefreshToken() {
  var status = document.getElementById('token-action-status');
  status.textContent = 'Verificando e renovando...';
  status.className = 'save-status';
  try {
    var res = await fetch('/api/token/auto-refresh', { method: 'POST' });
    var result = await res.json();
    if (result.action === 'renewed') {
      status.textContent = result.message;
      status.className = 'save-status success';
    } else if (result.action === 'ok') {
      status.textContent = result.message;
      status.className = 'save-status success';
    } else {
      status.textContent = result.message;
      status.className = 'save-status error';
    }
    loadTokenInspect();
    loadTokenHistory();
    loadTokenStatus();
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 8000);
}

async function exchangeLongLived() {
  var status = document.getElementById('token-action-status');
  status.textContent = 'Trocando para long-lived...';
  status.className = 'save-status';
  try {
    var res = await fetch('/api/token/exchange-long-lived', { method: 'POST' });
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Token trocado! Expira em ' + Math.floor((result.expiresIn || 0) / 86400) + ' dias.';
      status.className = 'save-status success';
    } else {
      status.textContent = 'Erro: ' + result.error;
      status.className = 'save-status error';
    }
    loadTokenInspect();
    loadTokenHistory();
    loadTokenStatus();
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 8000);
}

async function getPageToken() {
  var status = document.getElementById('token-action-status');
  status.textContent = 'Obtendo page token permanente...';
  status.className = 'save-status';
  try {
    var res = await fetch('/api/token/page-token', { method: 'POST' });
    var result = await res.json();
    if (result.success) {
      if (confirm('Page Token permanente obtido! Deseja usar este token como token principal? (Ele nunca expira, mas so funciona para operacoes da Page)')) {
        // Salvar como token principal
        await fetch('/api/update-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: result.token }),
        });
        status.textContent = 'Page Token permanente configurado!';
        status.className = 'save-status success';
        loadTokenInspect();
        loadTokenStatus();
      } else {
        status.textContent = 'Page Token obtido (nao salvo).';
        status.className = 'save-status success';
      }
    } else {
      status.textContent = 'Erro: ' + result.error;
      status.className = 'save-status error';
    }
    loadTokenHistory();
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 8000);
}

// ====== CAMPAIGN MANAGEMENT ======
// (campaign-management.js is loaded separately)

// ====== CRIATIVOS TAB ======

async function loadPersonas() {
  try {
    var res = await fetch('/api/personas');
    personas = await res.json();
    var select = document.getElementById('cr-persona');
    if (!select) return;
    select.innerHTML = personas.map(function(p) {
      return '<option value="' + p.id + '">' + p.name + '</option>';
    }).join('');
  } catch (err) {
    console.error('Erro personas:', err);
  }
}

async function loadCreatives() {
  try {
    var res = await fetch('/api/creatives');
    creatives = await res.json();
    renderCreatives();
  } catch (err) {
    console.error('Erro criativos:', err);
  }
}

function renderCreatives() {
  var container = document.getElementById('creatives-list');
  if (!Array.isArray(creatives) || creatives.length === 0) {
    container.innerHTML = '<p class="empty-state">Nenhum criativo cadastrado. Clique em "+ Adicionar Criativo" para comecar.</p>';
    return;
  }
  container.innerHTML = creatives.map(function(c) {
    var persona = personas.find(function(p) { return p.id === c.personaId; });
    var personaName = persona ? persona.name : c.personaId;
    var imgHtml = c.imageUrl
      ? '<img class="creative-card-img" src="' + c.imageUrl + '" alt="' + c.name + '">'
      : '<div class="creative-card-img">Sem imagem</div>';
    return '<div class="creative-card">' +
      imgHtml +
      '<div class="creative-card-body">' +
        '<span class="persona-tag">' + personaName + '</span>' +
        '<h4>' + c.name + '</h4>' +
        '<p><strong>' + c.headline + '</strong></p>' +
        '<p>' + (c.bodyText || '').substring(0, 80) + '</p>' +
      '</div>' +
      '<div class="creative-card-actions">' +
        '<button class="btn-small btn-remove" onclick="deleteCreative(\'' + c.id + '\')">Remover</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function showAddCreativeForm() {
  document.getElementById('creative-form').style.display = 'block';
}

function hideAddCreativeForm() {
  document.getElementById('creative-form').style.display = 'none';
  clearCreativeForm();
}

function clearCreativeForm() {
  document.getElementById('cr-name').value = '';
  document.getElementById('cr-headline').value = '';
  document.getElementById('cr-body').value = '';
  document.getElementById('cr-landing').value = '';
  document.getElementById('cr-headline-count').textContent = '0';
  document.getElementById('cr-body-count').textContent = '0';
  removeImage();
}

function setupCharCounters() {
  var headline = document.getElementById('cr-headline');
  var body = document.getElementById('cr-body');
  if (headline) headline.addEventListener('input', function() {
    document.getElementById('cr-headline-count').textContent = headline.value.length;
  });
  if (body) body.addEventListener('input', function() {
    document.getElementById('cr-body-count').textContent = body.value.length;
  });
}

// ====== IMAGE UPLOAD ======

var selectedFile = null;

function setupUploadZone() {
  var zone = document.getElementById('upload-zone');
  var input = document.getElementById('cr-image');
  if (!zone || !input) return;

  zone.addEventListener('click', function() { input.click(); });
  zone.addEventListener('dragover', function(e) { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', function() { zone.classList.remove('dragover'); });
  zone.addEventListener('drop', function(e) {
    e.preventDefault();
    zone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) handleFileSelect(e.dataTransfer.files[0]);
  });
  input.addEventListener('change', function() {
    if (input.files.length > 0) handleFileSelect(input.files[0]);
  });
}

function handleFileSelect(file) {
  if (!file.type.match(/^image\/(png|jpeg|webp)$/)) {
    alert('Formato invalido. Use PNG, JPG ou WebP.');
    return;
  }
  selectedFile = file;
  var reader = new FileReader();
  reader.onload = function(e) {
    document.getElementById('preview-img').src = e.target.result;
    document.getElementById('upload-preview').style.display = 'flex';
    document.getElementById('upload-zone').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  selectedFile = null;
  var preview = document.getElementById('upload-preview');
  var zone = document.getElementById('upload-zone');
  var input = document.getElementById('cr-image');
  if (preview) preview.style.display = 'none';
  if (zone) zone.style.display = 'block';
  if (input) input.value = '';
}

async function saveCreative() {
  var name = document.getElementById('cr-name').value;
  var headline = document.getElementById('cr-headline').value;
  var bodyText = document.getElementById('cr-body').value;
  var personaId = document.getElementById('cr-persona').value;
  var cta = document.getElementById('cr-cta').value;
  var landing = document.getElementById('cr-landing').value;

  if (!name || !headline) { alert('Preencha pelo menos o nome e a headline.'); return; }

  var status = document.getElementById('creative-save-status');
  status.textContent = 'Salvando...';

  var formData = new FormData();
  formData.append('name', name);
  formData.append('headline', headline);
  formData.append('bodyText', bodyText);
  formData.append('personaId', personaId);
  formData.append('callToAction', cta);
  formData.append('landingPage', landing);
  if (selectedFile) formData.append('image', selectedFile);

  try {
    var res = await fetch('/api/creatives', { method: 'POST', body: formData });
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Criativo salvo!';
      status.className = 'save-status success';
      hideAddCreativeForm();
      loadCreatives();
    } else {
      status.textContent = 'Erro: ' + (result.error || 'Erro desconhecido');
      status.className = 'save-status error';
    }
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  setTimeout(function() { status.textContent = ''; }, 3000);
}

async function deleteCreative(id) {
  if (!confirm('Remover este criativo?')) return;
  try {
    await fetch('/api/creatives/' + id, { method: 'DELETE' });
    loadCreatives();
  } catch (err) {
    console.error('Erro ao remover:', err);
  }
}

// ====== REPORTS TAB ======

var weeklyTrendChart = null;

async function loadReports() {
  try {
    var res = await fetch('/api/reports');
    var reports = await res.json();
    var select = document.getElementById('report-month-select');
    var emptyState = document.getElementById('reports-empty');
    var reportView = document.getElementById('monthly-report-view');
    if (!select) return;

    // Filtrar apenas relatorios mensais
    var monthlyReports = (reports || []).filter(function(r) { return r.type === 'monthly'; });

    if (monthlyReports.length === 0) {
      select.innerHTML = '<option value="">Nenhum relatorio disponivel</option>';
      if (emptyState) emptyState.style.display = 'block';
      if (reportView) reportView.style.display = 'none';
      return;
    }

    if (emptyState) emptyState.style.display = 'none';

    select.innerHTML = monthlyReports.map(function(r) {
      return '<option value="' + r.filename + '">' + r.date + '</option>';
    }).join('');

    // Carregar o mais recente automaticamente
    loadMonthlyReport(monthlyReports[0].filename);
  } catch (err) {
    console.error('Erro relatorios:', err);
  }
}

function onReportMonthChange() {
  var select = document.getElementById('report-month-select');
  if (select.value) loadMonthlyReport(select.value);
}

async function loadMonthlyReport(filename) {
  try {
    var res = await fetch('/api/reports/' + filename);
    var data = await res.json();
    if (data.error) return;

    var reportView = document.getElementById('monthly-report-view');
    var emptyState = document.getElementById('reports-empty');
    if (reportView) reportView.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';

    renderMonthlyReport(data);
  } catch (err) {
    console.error('Erro ao carregar relatorio:', err);
  }
}

async function generateMonthlyReport() {
  var btn = document.getElementById('btn-generate-report');
  var status = document.getElementById('report-gen-status');
  btn.disabled = true;
  status.textContent = 'Gerando relatorio...';
  status.className = 'save-status';

  try {
    var res = await fetch('/api/reports/generate-monthly', { method: 'POST' });
    var result = await res.json();
    if (result.success) {
      status.textContent = 'Relatorio gerado!';
      status.className = 'save-status success';
      await loadReports();
    } else {
      status.textContent = 'Erro: ' + (result.error || 'Erro desconhecido');
      status.className = 'save-status error';
    }
  } catch (err) {
    status.textContent = 'Erro: ' + err.message;
    status.className = 'save-status error';
  }
  btn.disabled = false;
  setTimeout(function() { status.textContent = ''; }, 5000);
}

function renderMonthlyReport(data) {
  // Resumo executivo
  setText('report-exec-summary', data.executiveSummary || 'Sem resumo disponivel.');

  // Indicadores primarios
  var primaryEl = document.getElementById('primary-indicators');
  if (primaryEl && data.primaryIndicators) {
    var pi = data.primaryIndicators;
    primaryEl.innerHTML =
      renderIndicatorCard('ROAS', pi.roas.value.toFixed(2), pi.roas.variation, pi.roas.status, '') +
      renderIndicatorCard('CPA', 'R$ ' + (pi.cpa.value / 100).toFixed(2), pi.cpa.variation, pi.cpa.status, 'inverted') +
      renderIndicatorCard('Conversoes', pi.conversions.value.toString(), pi.conversions.variation, pi.conversions.status, '');
  }

  // Indicadores secundarios
  var secondaryEl = document.getElementById('secondary-indicators');
  if (secondaryEl && data.secondaryIndicators) {
    var si = data.secondaryIndicators;
    secondaryEl.innerHTML =
      renderIndicatorCard('CTR', si.ctr.value.toFixed(2) + '%', si.ctr.variation, si.ctr.status, '') +
      renderIndicatorCard('CPC', 'R$ ' + (si.cpc.value / 100).toFixed(2), si.cpc.variation, si.cpc.status, 'inverted') +
      renderIndicatorCard('CPM', 'R$ ' + (si.cpm.value / 100).toFixed(2), si.cpm.variation, si.cpm.status, 'inverted') +
      renderIndicatorCard('Frequencia', si.frequency.value.toFixed(1), si.frequency.variation, si.frequency.status, '') +
      renderIndicatorCard('Alcance', formatNumber(si.reach.value), si.reach.variation, si.reach.status, '') +
      renderIndicatorCard('Impressoes', formatNumber(si.impressions.value), si.impressions.variation, si.impressions.status, '');
  }

  // Tendencia semanal (grafico)
  if (data.weeklyTrend && data.weeklyTrend.length > 0) {
    var labels = data.weeklyTrend.map(function(w) { return w.week; });
    var roasData = data.weeklyTrend.map(function(w) { return w.metrics.roas; });
    var spendData = data.weeklyTrend.map(function(w) { return w.metrics.spend / 100; });

    var ctx = document.getElementById('chart-weekly-trend');
    if (ctx) {
      if (weeklyTrendChart) weeklyTrendChart.destroy();
      weeklyTrendChart = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'ROAS',
              data: roasData,
              type: 'line',
              borderColor: '#34d399',
              backgroundColor: 'rgba(52,211,153,0.1)',
              yAxisID: 'y1',
              tension: 0.3,
              pointRadius: 5,
              pointBackgroundColor: '#34d399',
            },
            {
              label: 'Gasto (R$)',
              data: spendData,
              backgroundColor: 'rgba(79,140,255,0.4)',
              borderColor: '#4f8cff',
              borderWidth: 1,
              yAxisID: 'y',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: true,
          plugins: { legend: { labels: { color: '#9aa0b2' } } },
          scales: {
            x: { grid: { color: '#2d3148' }, ticks: { color: '#9aa0b2' } },
            y: {
              position: 'left',
              grid: { color: '#2d3148' },
              ticks: { color: '#9aa0b2', callback: function(v) { return 'R$ ' + v; } },
              title: { display: true, text: 'Gasto (R$)', color: '#9aa0b2' },
            },
            y1: {
              position: 'right',
              grid: { drawOnChartArea: false },
              ticks: { color: '#34d399' },
              title: { display: true, text: 'ROAS', color: '#34d399' },
            },
          },
        },
      });
    }
  }

  // Melhores criativos
  var bestBody = document.getElementById('best-creatives-body');
  if (bestBody && data.bestCreatives) {
    if (data.bestCreatives.length === 0) {
      bestBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">Sem dados de criativos</td></tr>';
    } else {
      bestBody.innerHTML = data.bestCreatives.map(function(c) {
        var roasClass = c.roas >= 3 ? 'roas-good' : c.roas < 1 ? 'roas-bad' : '';
        return '<tr>' +
          '<td>' + (c.name || c.id) + '</td>' +
          '<td class="' + roasClass + '">' + c.roas.toFixed(2) + '</td>' +
          '<td>' + c.ctr.toFixed(2) + '%</td>' +
          '<td>R$ ' + (c.cpa / 100).toFixed(2) + '</td>' +
          '<td>' + c.conversions + '</td>' +
          '<td>' + formatNumber(c.impressions) + '</td>' +
        '</tr>';
      }).join('');
    }
  }

  // Piores criativos
  var worstBody = document.getElementById('worst-creatives-body');
  if (worstBody && data.worstCreatives) {
    if (data.worstCreatives.length === 0) {
      worstBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-secondary)">Sem dados</td></tr>';
    } else {
      worstBody.innerHTML = data.worstCreatives.map(function(c) {
        return '<tr>' +
          '<td>' + (c.name || c.id) + '</td>' +
          '<td class="roas-bad">' + c.roas.toFixed(2) + '</td>' +
          '<td>' + c.ctr.toFixed(2) + '%</td>' +
          '<td>R$ ' + (c.spend / 100).toFixed(2) + '</td>' +
          '<td>' + c.conversions + '</td>' +
        '</tr>';
      }).join('');
    }
  }

  // Diagnostico
  var diagEl = document.getElementById('diagnostic-hypotheses');
  if (diagEl && data.diagnosticHypotheses) {
    diagEl.innerHTML = data.diagnosticHypotheses.map(function(h) {
      var severityLabel = h.severity === 'critical' ? 'Critico' : h.severity === 'warning' ? 'Atencao' : 'Info';
      return '<div class="diagnostic-card severity-' + h.severity + '">' +
        '<div class="diagnostic-header">' +
          '<span class="diagnostic-severity">' + severityLabel + '</span>' +
          '<span class="diagnostic-area">' + h.area + '</span>' +
        '</div>' +
        '<p class="diagnostic-hypothesis">' + h.hypothesis + '</p>' +
        '<p class="diagnostic-evidence">' + h.evidence + '</p>' +
        '<p class="diagnostic-action">' + h.suggestedAction + '</p>' +
      '</div>';
    }).join('');
  }

  // Proximos passos
  var stepsEl = document.getElementById('next-steps');
  if (stepsEl && data.nextSteps) {
    stepsEl.innerHTML = data.nextSteps.map(function(s) {
      return '<div class="next-step-card">' +
        '<span class="step-priority priority-' + s.priority + '">' + s.priority.toUpperCase() + '</span>' +
        '<div class="step-content">' +
          '<p class="step-action">' + s.action + '</p>' +
          '<p class="step-reason">' + s.reason + '</p>' +
          '<p class="step-deadline">Prazo: ' + s.deadline + '</p>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // Footer
  if (data.generatedAt) {
    setText('report-generated-at', 'Relatorio gerado em: ' + new Date(data.generatedAt).toLocaleString('pt-BR'));
  }
}

function renderIndicatorCard(label, value, variation, status, type) {
  var variationNum = variation || 0;
  var isInverted = type === 'inverted';
  var variationClass = variationNum === 0 ? 'neutral' :
    (isInverted ? (variationNum > 0 ? 'negative' : 'positive') : (variationNum > 0 ? 'positive' : 'negative'));
  var arrow = variationNum > 0 ? '&#9650; ' : variationNum < 0 ? '&#9660; ' : '';
  var variationText = variationNum !== 0 ? arrow + Math.abs(variationNum).toFixed(1) + '%' : 'Sem variacao';

  return '<div class="report-indicator-card status-' + status + '">' +
    '<p class="indicator-label">' + label + '</p>' +
    '<p class="indicator-value">' + value + '</p>' +
    '<p class="indicator-variation ' + variationClass + '">' + variationText + '</p>' +
  '</div>';
}

// ====== HELPERS ======

function setText(id, text) {
  var el = document.getElementById(id);
  if (el) el.textContent = text;
}

function formatNumber(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return n.toString();
}
