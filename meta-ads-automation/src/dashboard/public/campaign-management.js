/**
 * Campaign Management - Multi-campaign system
 * States/cities data, campaign CRUD, interests, deploy
 */

// ====== BRAZILIAN STATES & CITIES DATA ======

var BR_STATES_CITIES = {
  'AC': { name: 'Acre', cities: ['Rio Branco','Cruzeiro do Sul','Sena Madureira','Tarauacá','Feijó','Brasiléia','Senador Guiomard','Plácido de Castro','Xapuri','Epitaciolândia'] },
  'AL': { name: 'Alagoas', cities: ['Maceió','Arapiraca','Rio Largo','Palmeira dos Índios','União dos Palmares','Penedo','São Miguel dos Campos','Coruripe','Delmiro Gouveia','Marechal Deodoro'] },
  'AP': { name: 'Amapá', cities: ['Macapá','Santana','Laranjal do Jari','Oiapoque','Mazagão','Porto Grande','Tartarugalzinho'] },
  'AM': { name: 'Amazonas', cities: ['Manaus','Parintins','Itacoatiara','Manacapuru','Coari','Tefé','Tabatinga','Maués','Iranduba','Humaitá','São Gabriel da Cachoeira','Benjamin Constant'] },
  'BA': { name: 'Bahia', cities: ['Salvador','Feira de Santana','Vitória da Conquista','Camaçari','Itabuna','Juazeiro','Lauro de Freitas','Ilhéus','Jequié','Teixeira de Freitas','Barreiras','Alagoinhas','Porto Seguro','Simões Filho','Paulo Afonso','Eunápolis','Santo Antônio de Jesus','Valença','Candeias','Guanambi','Luís Eduardo Magalhães','Cruz das Almas','Brumado','Irecê'] },
  'CE': { name: 'Ceará', cities: ['Fortaleza','Caucaia','Juazeiro do Norte','Maracanaú','Sobral','Crato','Itapipoca','Maranguape','Iguatu','Quixadá','Canindé','Pacatuba','Crateús','Aquiraz','Pacajus','Cascavel','Aracati','Tianguá','Russas','Eusébio'] },
  'DF': { name: 'Distrito Federal', cities: ['Brasília','Ceilândia','Taguatinga','Samambaia','Plano Piloto','Planaltina','Águas Claras','Recanto das Emas','Gama','Guará','Santa Maria','Sobradinho','São Sebastião'] },
  'ES': { name: 'Espírito Santo', cities: ['Vitória','Vila Velha','Serra','Cariacica','Cachoeiro de Itapemirim','Linhares','São Mateus','Colatina','Guarapari','Aracruz','Viana','Nova Venécia'] },
  'GO': { name: 'Goiás', cities: ['Goiânia','Aparecida de Goiânia','Anápolis','Rio Verde','Luziânia','Águas Lindas de Goiás','Valparaíso de Goiás','Trindade','Formosa','Novo Gama','Itumbiara','Senador Canedo','Catalão','Jataí','Caldas Novas','Inhumas','Mineiros'] },
  'MA': { name: 'Maranhão', cities: ['São Luís','Imperatriz','São José de Ribamar','Timon','Caxias','Codó','Paço do Lumiar','Açailândia','Bacabal','Balsas','Santa Inês','Chapadinha','Barra do Corda','Pinheiro'] },
  'MT': { name: 'Mato Grosso', cities: ['Cuiabá','Várzea Grande','Rondonópolis','Sinop','Tangará da Serra','Cáceres','Sorriso','Lucas do Rio Verde','Primavera do Leste','Barra do Garças','Alta Floresta','Campo Verde','Nova Mutum'] },
  'MS': { name: 'Mato Grosso do Sul', cities: ['Campo Grande','Dourados','Três Lagoas','Corumbá','Ponta Porã','Naviraí','Nova Andradina','Aquidauana','Sidrolândia','Paranaíba','Maracaju'] },
  'MG': { name: 'Minas Gerais', cities: ['Belo Horizonte','Uberlândia','Contagem','Juiz de Fora','Betim','Montes Claros','Ribeirão das Neves','Uberaba','Governador Valadares','Ipatinga','Sete Lagoas','Divinópolis','Santa Luzia','Ibirité','Poços de Caldas','Patos de Minas','Teófilo Otoni','Pouso Alegre','Barbacena','Varginha','Araguari','Itajubá','Passos','Lavras','Nova Lima','Itabira','Araxá','Ituiutaba'] },
  'PA': { name: 'Pará', cities: ['Belém','Ananindeua','Santarém','Marabá','Parauapebas','Castanhal','Abaetetuba','Cametá','Marituba','Bragança','Tucuruí','Altamira','Barcarena','Paragominas'] },
  'PB': { name: 'Paraíba', cities: ['João Pessoa','Campina Grande','Santa Rita','Patos','Bayeux','Sousa','Cabedelo','Cajazeiras','Guarabira','Sapé','Mamanguape','Queimadas','Monteiro'] },
  'PR': { name: 'Paraná', cities: ['Curitiba','Londrina','Maringá','Ponta Grossa','Cascavel','São José dos Pinhais','Foz do Iguaçu','Colombo','Guarapuava','Paranaguá','Araucária','Toledo','Apucarana','Pinhais','Campo Largo','Arapongas','Umuarama','Cambé','Campo Mourão','Francisco Beltrão','Paranavaí'] },
  'PE': { name: 'Pernambuco', cities: ['Recife','Jaboatão dos Guararapes','Olinda','Caruaru','Petrolina','Paulista','Cabo de Santo Agostinho','Camaragibe','Garanhuns','Vitória de Santo Antão','Igarassu','São Lourenço da Mata','Serra Talhada','Carpina','Goiana','Gravatá'] },
  'PI': { name: 'Piauí', cities: ['Teresina','Parnaíba','Picos','Piripiri','Floriano','Barras','Campo Maior','União','Altos','José de Freitas','Oeiras'] },
  'RJ': { name: 'Rio de Janeiro', cities: ['Rio de Janeiro','São Gonçalo','Duque de Caxias','Nova Iguaçu','Niterói','Belford Roxo','São João de Meriti','Campos dos Goytacazes','Petrópolis','Volta Redonda','Magé','Itaboraí','Mesquita','Nova Friburgo','Barra Mansa','Macaé','Cabo Frio','Nilópolis','Teresópolis','Angra dos Reis','Resende','Maricá','Rio das Ostras'] },
  'RN': { name: 'Rio Grande do Norte', cities: ['Natal','Mossoró','Parnamirim','São Gonçalo do Amarante','Macaíba','Ceará-Mirim','Caicó','Assu','Currais Novos','Santa Cruz','Pau dos Ferros'] },
  'RS': { name: 'Rio Grande do Sul', cities: ['Porto Alegre','Caxias do Sul','Pelotas','Canoas','Santa Maria','Gravataí','Viamão','Novo Hamburgo','São Leopoldo','Rio Grande','Alvorada','Passo Fundo','Sapucaia do Sul','Cachoeirinha','Santa Cruz do Sul','Uruguaiana','Bagé','Bento Gonçalves','Erechim','Guaíba','Lajeado','Ijuí','Alegrete'] },
  'RO': { name: 'Rondônia', cities: ['Porto Velho','Ji-Paraná','Ariquemes','Vilhena','Cacoal','Rolim de Moura','Jaru','Guajará-Mirim','Ouro Preto do Oeste'] },
  'RR': { name: 'Roraima', cities: ['Boa Vista','Rorainópolis','Caracaraí','Alto Alegre','Pacaraima','Cantá','Bonfim','Mucajaí'] },
  'SC': { name: 'Santa Catarina', cities: ['Florianópolis','Joinville','Blumenau','São José','Chapecó','Criciúma','Itajaí','Jaraguá do Sul','Palhoça','Lages','Balneário Camboriú','Brusque','Tubarão','São Bento do Sul','Caçador','Concórdia','Camboriú','Navegantes','Rio do Sul','Gaspar','Indaial'] },
  'SP': { name: 'São Paulo', cities: ['São Paulo','Guarulhos','Campinas','São Bernardo do Campo','Santo André','São José dos Campos','Osasco','Ribeirão Preto','Sorocaba','Mauá','São José do Rio Preto','Santos','Mogi das Cruzes','Diadema','Jundiaí','Piracicaba','Carapicuíba','Bauru','Itaquaquecetuba','São Vicente','Franca','Praia Grande','Guarujá','Taubaté','Limeira','Suzano','Taboão da Serra','Sumaré','Barueri','Embu das Artes','Indaiatuba','Cotia','Marília','Americana','Araraquara','Jacareí','Hortolândia','Presidente Prudente','Rio Claro','Araçatuba'] },
  'SE': { name: 'Sergipe', cities: ['Aracaju','Nossa Senhora do Socorro','Lagarto','Itabaiana','São Cristóvão','Estância','Tobias Barreto','Simão Dias','Capela'] },
  'TO': { name: 'Tocantins', cities: ['Palmas','Araguaína','Gurupi','Porto Nacional','Paraíso do Tocantins','Colinas do Tocantins','Guaraí','Tocantinópolis','Dianópolis'] }
};

// ====== SETUP ======

function setupCampaignForm() {
  var stateSelect = document.getElementById('camp-state');
  if (!stateSelect) return;

  var sortedStates = Object.keys(BR_STATES_CITIES).sort(function(a, b) {
    return BR_STATES_CITIES[a].name.localeCompare(BR_STATES_CITIES[b].name);
  });
  sortedStates.forEach(function(uf) {
    var opt = document.createElement('option');
    opt.value = uf;
    opt.textContent = uf + ' - ' + BR_STATES_CITIES[uf].name;
    stateSelect.appendChild(opt);
  });

  var interestInput = document.getElementById('camp-interest-input');
  if (interestInput) {
    interestInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') { e.preventDefault(); addInterestFromInput(); }
    });
  }

  var today = new Date();
  var startInput = document.getElementById('camp-start-date');
  if (startInput) startInput.value = today.toISOString().split('T')[0];
  var endDate = new Date(today);
  endDate.setDate(endDate.getDate() + 30);
  var endInput = document.getElementById('camp-end-date');
  if (endInput) endInput.value = endDate.toISOString().split('T')[0];
}

// ====== STATE/CITY CASCADING ======

function onStateChange() {
  var stateSelect = document.getElementById('camp-state');
  var citySelect = document.getElementById('camp-city');
  var btnAdd = document.getElementById('btn-add-city');
  var uf = stateSelect.value;

  citySelect.innerHTML = '';
  if (!uf) {
    citySelect.innerHTML = '<option value="">Selecione o estado primeiro...</option>';
    citySelect.disabled = true;
    btnAdd.disabled = true;
    return;
  }

  var cities = BR_STATES_CITIES[uf].cities.slice().sort();
  citySelect.innerHTML = '<option value="">Selecione o município...</option>';
  cities.forEach(function(city) {
    var opt = document.createElement('option');
    opt.value = city;
    opt.textContent = city;
    citySelect.appendChild(opt);
  });
  citySelect.disabled = false;
  btnAdd.disabled = false;
}

function addSelectedCity() {
  var citySelect = document.getElementById('camp-city');
  var stateSelect = document.getElementById('camp-state');
  var city = citySelect.value;
  var uf = stateSelect.value;
  if (!city || !uf) return;

  var key = city + ' - ' + uf;
  if (selectedCities.some(function(c) { return c.key === key; })) return;

  selectedCities.push({ city: city, state: uf, key: key });
  renderSelectedCities();
  citySelect.value = '';
}

function removeCity(key) {
  selectedCities = selectedCities.filter(function(c) { return c.key !== key; });
  renderSelectedCities();
}

function renderSelectedCities() {
  var container = document.getElementById('selected-cities');
  var wrapper = document.getElementById('selected-cities-wrapper');
  if (!container) return;

  if (selectedCities.length === 0) {
    wrapper.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  wrapper.style.display = 'block';
  container.innerHTML = selectedCities.map(function(c) {
    return '<span class="tag">' + c.key +
      ' <button class="tag-remove" onclick="removeCity(\'' + c.key.replace(/'/g, "\\'") + '\')">&times;</button></span>';
  }).join('');
}

// ====== INTERESTS ======

function addInterestFromInput() {
  var input = document.getElementById('camp-interest-input');
  var value = input.value.trim();
  if (!value) return;
  if (selectedInterests.indexOf(value) !== -1) return;
  selectedInterests.push(value);
  renderSelectedInterests();
  input.value = '';
  input.focus();
}

function removeInterest(interest) {
  selectedInterests = selectedInterests.filter(function(i) { return i !== interest; });
  renderSelectedInterests();
}

function renderSelectedInterests() {
  var container = document.getElementById('selected-interests');
  if (!container) return;
  container.innerHTML = selectedInterests.map(function(i) {
    return '<span class="tag">' + i +
      ' <button class="tag-remove" onclick="removeInterest(\'' + i.replace(/'/g, "\\'") + '\')">&times;</button></span>';
  }).join('');
}

// ====== CAMPAIGN FORM ======

function showCampaignForm(campaignId) {
  editingCampaignId = campaignId || null;
  var form = document.getElementById('campaign-form');
  var title = document.getElementById('campaign-form-title');
  var btn = document.getElementById('btn-save-campaign');

  if (editingCampaignId) {
    title.textContent = 'Editar Campanha';
    btn.textContent = 'Salvar Alterações';
    var camp = campaignConfigs.find(function(c) { return c.id === editingCampaignId; });
    if (camp) populateCampaignForm(camp);
  } else {
    title.textContent = 'Nova Campanha';
    btn.textContent = 'Criar Campanha';
    clearCampaignForm();
  }

  form.style.display = 'block';
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function hideCampaignForm() {
  document.getElementById('campaign-form').style.display = 'none';
  clearCampaignForm();
  editingCampaignId = null;
}

function clearCampaignForm() {
  document.getElementById('camp-name').value = '';
  document.getElementById('camp-focus').value = '';
  document.getElementById('camp-funnel').value = '';
  document.getElementById('camp-daily-budget').value = '';
  document.getElementById('camp-objective').value = 'OUTCOME_AWARENESS';
  document.getElementById('camp-bid-strategy').value = 'LOWEST_COST_WITHOUT_CAP';
  document.getElementById('camp-age-min').value = '18';
  document.getElementById('camp-age-max').value = '65';
  document.getElementById('camp-gender').value = '0';
  document.getElementById('camp-state').value = '';
  document.getElementById('camp-interest-input').value = '';
  selectedCities = [];
  selectedInterests = [];
  renderSelectedCities();
  renderSelectedInterests();
  onStateChange();

  var today = new Date();
  document.getElementById('camp-start-date').value = today.toISOString().split('T')[0];
  var endDate = new Date(today);
  endDate.setDate(endDate.getDate() + 30);
  document.getElementById('camp-end-date').value = endDate.toISOString().split('T')[0];
}

function populateCampaignForm(camp) {
  document.getElementById('camp-name').value = camp.name || '';
  document.getElementById('camp-focus').value = camp.focus || '';
  document.getElementById('camp-funnel').value = camp.funnel || '';
  document.getElementById('camp-start-date').value = camp.startDate || '';
  document.getElementById('camp-end-date').value = camp.endDate || '';
  document.getElementById('camp-daily-budget').value = camp.dailyBudget ? (camp.dailyBudget / 100).toFixed(2) : '';
  document.getElementById('camp-objective').value = camp.objective || 'OUTCOME_AWARENESS';
  document.getElementById('camp-bid-strategy').value = camp.bidStrategy || 'LOWEST_COST_WITHOUT_CAP';
  document.getElementById('camp-age-min').value = camp.ageMin || '18';
  document.getElementById('camp-age-max').value = camp.ageMax || '65';
  document.getElementById('camp-gender').value = camp.gender != null ? camp.gender.toString() : '0';
  selectedCities = camp.cities ? camp.cities.slice() : [];
  selectedInterests = camp.interests ? camp.interests.slice() : [];
  renderSelectedCities();
  renderSelectedInterests();
}

// ====== CAMPAIGN CRUD ======

function saveCampaignConfig() {
  var name = document.getElementById('camp-name').value.trim();
  var focus = document.getElementById('camp-focus').value;
  var funnel = document.getElementById('camp-funnel').value;
  var startDate = document.getElementById('camp-start-date').value;
  var endDate = document.getElementById('camp-end-date').value;
  var dailyBudget = document.getElementById('camp-daily-budget').value;
  var objective = document.getElementById('camp-objective').value;
  var bidStrategy = document.getElementById('camp-bid-strategy').value;
  var ageMin = document.getElementById('camp-age-min').value;
  var ageMax = document.getElementById('camp-age-max').value;
  var gender = document.getElementById('camp-gender').value;

  if (!name) { alert('Preencha o nome da campanha.'); return; }
  if (!focus) { alert('Selecione o foco da campanha.'); return; }
  if (!funnel) { alert('Selecione o tipo de campanha (funil).'); return; }
  if (!startDate || !endDate) { alert('Preencha as datas de início e término.'); return; }
  if (!dailyBudget || parseFloat(dailyBudget) <= 0) { alert('Preencha o custo diário máximo.'); return; }

  var campaign = {
    id: editingCampaignId || 'camp_' + Date.now(),
    name: name,
    focus: focus,
    funnel: funnel,
    startDate: startDate,
    endDate: endDate,
    dailyBudget: Math.round(parseFloat(dailyBudget) * 100),
    objective: objective,
    bidStrategy: bidStrategy,
    ageMin: parseInt(ageMin),
    ageMax: parseInt(ageMax),
    gender: parseInt(gender),
    cities: selectedCities.slice(),
    interests: selectedInterests.slice(),
    createdAt: editingCampaignId ? undefined : new Date().toISOString(),
    status: 'CONFIGURED'
  };

  if (editingCampaignId) {
    var idx = campaignConfigs.findIndex(function(c) { return c.id === editingCampaignId; });
    if (idx !== -1) {
      campaign.createdAt = campaignConfigs[idx].createdAt;
      campaignConfigs[idx] = campaign;
    }
  } else {
    campaignConfigs.unshift(campaign);
  }

  persistCampaignConfigs();
  renderCampaignConfigs();
  hideCampaignForm();
}

function deleteCampaignConfig(id) {
  if (!confirm('Tem certeza que deseja remover esta campanha?')) return;
  campaignConfigs = campaignConfigs.filter(function(c) { return c.id !== id; });
  persistCampaignConfigs();
  renderCampaignConfigs();
}

async function deployCampaignConfig(id) {
  var camp = campaignConfigs.find(function(c) { return c.id === id; });
  if (!camp) return;
  if (!confirm('Confirma o deploy da campanha "' + camp.name + '" no Meta Ads?\n\nSerá criada como PAUSED.')) return;

  try {
    var res = await fetch('/api/deploy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign: camp }),
    });
    var result = await res.json();
    if (result.success) {
      camp.status = 'DEPLOYED';
      persistCampaignConfigs();
      renderCampaignConfigs();
      alert('Deploy concluído! Campanha criada como PAUSED no Meta Ads.');
    } else {
      alert('Erro no deploy: ' + (result.error || 'Erro desconhecido'));
    }
  } catch (err) {
    alert('Erro no deploy: ' + err.message);
  }
}

// ====== PERSISTENCE ======

function persistCampaignConfigs() {
  try {
    localStorage.setItem('campaignConfigs', JSON.stringify(campaignConfigs));
  } catch (e) {
    console.error('Erro ao salvar campanhas:', e);
  }
}

function loadCampaignConfigs() {
  try {
    var stored = localStorage.getItem('campaignConfigs');
    if (stored) campaignConfigs = JSON.parse(stored);
  } catch (e) {
    console.error('Erro ao carregar campanhas:', e);
  }
  renderCampaignConfigs();
}

// ====== RENDER CAMPAIGN LIST ======

var FOCUS_LABELS = {
  'BRAND_AWARENESS': 'Reconhecimento de Marca',
  'MEETING_SCHEDULING': 'Agendamento de Reunião',
  'DIRECT_SALES': 'Vendas Diretas',
  'REMARKETING': 'Remarketing',
  'VIEW_LOOKALIKE': 'Visualização e Lookalike'
};
var FUNNEL_LABELS = { 'TOFU': 'Topo de Funil', 'MOFU': 'Meio de Funil', 'BOFU': 'Fundo de Funil' };
var GENDER_LABELS = { '0': 'Todos', '1': 'Masculino', '2': 'Feminino' };
var OBJECTIVE_LABELS = {
  'OUTCOME_AWARENESS': 'Reconhecimento', 'OUTCOME_TRAFFIC': 'Tráfego',
  'OUTCOME_ENGAGEMENT': 'Engajamento', 'OUTCOME_LEADS': 'Cadastros',
  'OUTCOME_SALES': 'Vendas', 'OUTCOME_APP_PROMOTION': 'Promoção de App'
};

function renderCampaignConfigs() {
  var container = document.getElementById('campaigns-config-list');
  var badge = document.getElementById('campaigns-count-badge');
  if (!container) return;

  badge.textContent = campaignConfigs.length + ' campanha' + (campaignConfigs.length !== 1 ? 's' : '');

  if (campaignConfigs.length === 0) {
    container.innerHTML = '<p class="empty-state">Nenhuma campanha configurada. Clique em "+ Nova Campanha" para começar.</p>';
    return;
  }

  container.innerHTML = campaignConfigs.map(function(c) {
    var focusLabel = FOCUS_LABELS[c.focus] || c.focus;
    var funnelLabel = FUNNEL_LABELS[c.funnel] || c.funnel;
    var genderLabel = GENDER_LABELS[String(c.gender)] || 'Todos';
    var objectiveLabel = OBJECTIVE_LABELS[c.objective] || c.objective;
    var budgetStr = 'R$ ' + (c.dailyBudget / 100).toFixed(2) + '/dia';
    var dateStr = formatDateBR(c.startDate) + ' até ' + formatDateBR(c.endDate);
    var ageStr = c.ageMin + ' - ' + c.ageMax + (c.ageMax >= 65 ? '+' : '') + ' anos';

    var citiesHtml = '';
    if (c.cities && c.cities.length > 0) {
      citiesHtml = '<div class="campaign-card-tags">' +
        c.cities.map(function(ct) { return '<span class="mini-tag">' + ct.key + '</span>'; }).join('') + '</div>';
    }

    var interestsHtml = '';
    if (c.interests && c.interests.length > 0) {
      interestsHtml = '<div class="campaign-card-tags">' +
        c.interests.map(function(i) { return '<span class="mini-tag">' + i + '</span>'; }).join('') + '</div>';
    }

    var statusBadge = c.status === 'DEPLOYED'
      ? '<span class="badge badge-excellent">DEPLOYED</span>'
      : '<span class="badge badge-attention">CONFIGURADA</span>';

    return '<div class="campaign-config-card">' +
      '<div class="campaign-card-header"><div>' +
        '<h4>' + c.name + '</h4>' +
        '<div class="campaign-card-badges">' +
          '<span class="badge badge-focus">' + focusLabel + '</span>' +
          '<span class="badge badge-funnel-' + c.funnel + '">' + funnelLabel + '</span>' +
          statusBadge +
        '</div>' +
      '</div></div>' +
      '<div class="campaign-card-details">' +
        '<div class="detail-item"><span class="detail-label">Período:</span><span class="detail-value">' + dateStr + '</span></div>' +
        '<div class="detail-item"><span class="detail-label">Orçamento:</span><span class="detail-value">' + budgetStr + '</span></div>' +
        '<div class="detail-item"><span class="detail-label">Objetivo:</span><span class="detail-value">' + objectiveLabel + '</span></div>' +
        '<div class="detail-item"><span class="detail-label">Idade:</span><span class="detail-value">' + ageStr + '</span></div>' +
        '<div class="detail-item"><span class="detail-label">Gênero:</span><span class="detail-value">' + genderLabel + '</span></div>' +
        (c.cities && c.cities.length > 0 ? '<div class="detail-item" style="grid-column:1/-1"><span class="detail-label">Regiões:</span>' + citiesHtml + '</div>' : '') +
        (c.interests && c.interests.length > 0 ? '<div class="detail-item" style="grid-column:1/-1"><span class="detail-label">Interesses:</span>' + interestsHtml + '</div>' : '') +
      '</div>' +
      '<div class="campaign-card-actions">' +
        '<button class="btn-small" onclick="showCampaignForm(\'' + c.id + '\')">Editar</button>' +
        (c.status !== 'DEPLOYED' ? '<button class="btn-deploy" style="padding:8px 20px;font-size:0.8rem" onclick="deployCampaignConfig(\'' + c.id + '\')">Deploy</button>' : '') +
        '<button class="btn-small btn-remove" onclick="deleteCampaignConfig(\'' + c.id + '\')">Remover</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function formatDateBR(dateStr) {
  if (!dateStr) return '--';
  var parts = dateStr.split('-');
  return parts[2] + '/' + parts[1] + '/' + parts[0];
}
