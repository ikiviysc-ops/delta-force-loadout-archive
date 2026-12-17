(() => {
  'use strict';

  const pageContent = document.getElementById('tool-page-content');
  const toolHub = document.getElementById('tool-hub');
  const armory = document.getElementById('armory');
  const navItems = [...document.querySelectorAll('.portal-nav-item')];
  const allowedPages = new Set(['armory', 'maps', 'market', 'archive', 'tactics']);
  const officialMap = 'https://df.qq.com/cp/a20240729directory/m/index.html';
  const officialHome = 'https://df.qq.com/index.shtml';
  const orzice = 'https://orzice.com';
  const thgl = 'https://deltaforce.th.gl';
  const mapData = [
    { name: '零号大坝', id: 'Dam_Iris', slug: '零号大坝', symbol: '01', note: '水电工程区 · 烽火行动地图' },
    { name: '长弓溪谷', id: 'Forrest', slug: '长弓溪谷', symbol: '02', note: '山谷与村落 · 烽火行动地图' },
    { name: '航天基地', id: 'SpaceCenter', slug: '航天基地', symbol: '03', note: '航天设施区 · 烽火行动地图' },
    { name: '巴克什', id: 'Brakkesh', slug: '巴克什', symbol: '04', note: '城市交战区 · 烽火行动地图' },
    { name: '潮汐监狱', id: 'Tide', slug: '潮汐监狱', symbol: '05', note: '海岛监狱区 · 烽火行动地图' },
    { name: '核电站 AZ3', id: 'AZ-5', slug: 'AZ3', symbol: '06', note: '核能实验区 · 烽火行动地图' }
  ];

  const iconPaths = {
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/><circle cx="12" cy="10" r="1.5"/>',
    chart: '<path d="M4 20V5m0 15h17M7 15l4-4 3 2 6-7m-2 0h3v3"/>',
    box: '<path d="m12 3 8 4v10l-8 4-8-4V7zm-8 4 8 4 8-4m-8 4v10m-4-13 8-4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    list: '<path d="M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01"/>',
    shield: '<path d="M12 3 20 6v5c0 5-3.2 8.2-8 10-4.8-1.8-8-5-8-10V6zm-3 9 2 2 4-4"/>',
    bullet: '<path d="M12 3c3 3 5 5.7 5 9a5 5 0 0 1-10 0c0-3.3 2-6 5-9Z"/><path d="M10 14a2 2 0 0 0 2 2"/>',
    factory: '<path d="M3 21V9l6 3V8l6 4V5h4v16zM6 17h2m3 0h2m3 0h2"/>',
    clipboard: '<path d="M8 4H5v17h14V4h-3M9 3h6v4H9zm0 9h6m-6 4h6"/>',
    calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8v3H8zm0 7h2m4 0h2m-8 3h2m4 0h2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 3.9l-1.1 1.1m3.1 6a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1"/>',
    spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm6 12 .8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15Z"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>'
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.spark}</svg>`;
  }

  function featureCard({ icon: glyph = 'spark', title, description, href, source = 'IKIVIY 本机工具', tags = [], image = '', loading = 'lazy', external = true, accent = '' }) {
    const link = href || '#';
    const isExternal = external && /^https?:/.test(link);
    return `<a class="feature-card${image ? ' feature-card-map' : ''}${accent ? ` ${accent}` : ''}" href="${link}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''}>
      ${image ? `<div class="feature-card-image"><img src="${image}" alt="${title}地图预览" loading="${loading}" decoding="async" width="640" height="360"><span class="map-preview-fallback-label">地图预览暂不可用 · 点此打开来源地图</span><span class="map-index">${glyph}</span><span class="map-open">打开地图 ${icon('arrow')}</span></div>` : `<div class="feature-card-symbol">${icon(glyph)}</div>`}
      <div class="feature-card-copy"><span class="feature-source">${source}</span><h3>${title}</h3><p>${description}</p>${tags.length ? `<div class="feature-tags">${tags.map(tag => `<span>${tag}</span>`).join('')}</div>` : ''}</div>
      <span class="feature-card-arrow" aria-hidden="true">${icon('arrow')}</span>
    </a>`;
  }

  function sectionBlock(title, subtitle, cards, id = '') {
    return `<section class="hub-section"${id ? ` id="${id}"` : ''}><div class="hub-section-heading"><div><p class="eyebrow"><span class="eyebrow-mark"></span> FIELD MODULES</p><h2>${title}</h2></div><p>${subtitle}</p></div><div class="feature-grid">${cards.join('')}</div></section>`;
  }

  function header(number, eyebrow, title, description, chips = []) {
    return `<header class="hub-heading"><div class="hub-heading-copy"><p class="eyebrow"><span class="eyebrow-mark"></span> ${eyebrow} <span class="hub-index">/ ${number}</span></p><h1 id="hub-title">${title}</h1><p class="hub-description">${description}</p>${chips.length ? `<div class="hub-chips">${chips.map(chip => `<span>${chip}</span>`).join('')}</div>` : ''}</div><div class="hub-stamp" aria-hidden="true"><span>IKIVIY</span><b>${number}</b><small>FIELD SYSTEMS</small></div></header>`;
  }

  function mapsPage() {
    const maps = mapData.map(map => featureCard({
      icon: map.symbol, title: map.name,
      description: `${map.note}。打开互动地图查看地图标记、区域与行动路线。`,
      href: `${thgl}/zh-CN/maps/${encodeURIComponent(map.slug)}`,
      source: '地图预览 · TH.GL',
      image: `https://cdn.th.gl/delta-force/map-tiles/${map.id}/preview.webp`,
      loading: Number(map.symbol) <= 2 ? 'eager' : 'lazy',
      tags: ['互动地图', '新窗口查看']
    }));
    const resources = [
      featureCard({ icon: 'target', title: '官方互动地图', description: '打开《三角洲行动》官方地图工具；官方页面提供地图、模式、楼层与点位浏览。坐标以官方页面说明为准。', href: officialMap, source: '腾讯官方工具', tags: ['官方来源', '地图与点位'] }),
      featureCard({ icon: 'map', title: '多模式地图入口', description: '从官方工具切换烽火、全面战场与黑潮爆破，并按地图和玩法查看标记。', href: officialMap, source: '腾讯官方工具', tags: ['烽火地带', '全面战场', '黑潮爆破'] }),
      featureCard({ icon: 'spark', title: '地图标记图鉴', description: '浏览撤离点、出生点、首领与兴趣点等公开地图情报；不同站点的覆盖与更新节奏可能不同。', href: `${thgl}/maps`, source: '第三方互动地图', tags: ['按地图查找', '点位图层'] }),
      featureCard({ icon: 'link', title: '官方地图更新说明', description: '地图坐标会随赛季更新。查看官方地图页中的版本提示与更新说明，再决定是否沿用旧路线。', href: officialMap, source: '腾讯官方工具', tags: ['版本核对', '坐标更新'] }),
      featureCard({ icon: 'spark', title: '官网赛季与版本公告', description: '通过游戏官网核对当前赛季、模式与官方公告；功能活动和页面内容以官方发布为准。', href: officialHome, source: '腾讯游戏官网', tags: ['官方资讯', '赛季核对'] })
    ];
    return header('01', 'MAP INTEL', '地图情报', '先选战场，再找点位。收录主流烽火地图预览与官方地图入口；地图缩略图只作识别，详细坐标请打开来源站点核对。', ['6 张地图入口', '官方地图优先', '地图预览有来源']) +
      sectionBlock('选择行动地图', '预览来自 TH.GL，点击后进入其互动地图。点位不是本地离线数据。', maps, 'map-library') +
      sectionBlock('官方工具与路线情报', '链接到可公开访问的地图工具，不复制未经核对的坐标。', resources, 'map-resources') + routeNotesModule();
  }

  function marketPage() {
    const cards = [
      featureCard({ icon: 'chart', title: '实时市场看板', description: '查看物品分类、市场指数与近期涨跌排行。价格和交易状态以来源页面及游戏内交易行为准。', href: `${orzice}/v/market_board`, source: '小涛查 · 第三方', tags: ['市场指数', '价格时效以来源为准'] }),
      featureCard({ icon: 'calculator', title: '寄售净收益计算', description: '手动填写预估成交价、材料成本与费用，快速估算扣除后的净收益。费用由你填写，不接实时盘口。', href: '#net-calculator', source: 'IKIVIY 本机工具', external: false, tags: ['自填价格', '只在本机计算'] }),
      featureCard({ icon: 'box', title: '单格价值速查', description: '按背包占格理解物品单位价值，帮助比较有限空间里优先带出的物品。', href: `${orzice}/v/item_jz`, source: '小涛查 · 第三方', tags: ['物资价值', '撤离取舍'] }),
      featureCard({ icon: 'bullet', title: '子弹行情与包收益', description: '浏览子弹价格、低价补货和自选包收益等入口；页面预测不保证未来成交。', href: `${orzice}/v/ammo`, source: '小涛查 · 第三方', tags: ['子弹价格', '自选包收益'] }),
      featureCard({ icon: 'box', title: '钥匙卡价格与补货', description: '查看钥匙卡分类、价格及补货预测。采购前请核对当前交易行和卡片耐久。', href: `${orzice}/v/keys`, source: '小涛查 · 第三方', tags: ['钥匙卡', '行情参考'] }),
      featureCard({ icon: 'factory', title: '特勤处制造收益', description: '按部门查看制造项目、时长和收益参考。物价、手续费与部门等级会影响实际结果。', href: `${orzice}/v/rb`, source: '小涛查 · 第三方', tags: ['今日制造', '补卡攻略'] }),
      featureCard({ icon: 'factory', title: '制造台分类', description: '技术中心、工作台、制药台、防具台四类制造入口，查看当前可生产项目。', href: `${orzice}/v/manufacture?t=1`, source: '小涛查 · 第三方', tags: ['四部门', '制造规划'] }),
      featureCard({ icon: 'chart', title: '物品价格历史与 API', description: '第三方开放平台文档列有物品资料、最新价格与历史曲线接口；调用需自行开通服务和 Token。Token 应由后端保管，不能写进公开网页。', href: 'https://work-api.apifox.cn/llms.txt', source: '第三方 API 文档', tags: ['需授权 Token', '本页未直连'] }),
      featureCard({ icon: 'shield', title: '游戏内交易规则', description: '寄售、绑定状态、手续费及价格区间都可能影响净收益。以当前版本游戏内规则为准。', href: 'https://www.233leyuan.com/post-detail/1843477653703659520', source: '公开攻略参考', tags: ['规则说明', '非实时行情'] })
    ];
    return header('02', 'MARKET INTEL', '物资市场', '行情、单格价值、弹药与制造入口集中浏览。外部市场数字属于参考，不是 IKIVIY 的实时数据承诺。', ['行情与趋势', '制造参考', '注明数据边界']) +
      sectionBlock('市场与制造工具', '来源网站会独立更新；使用时请查看其页面显示的时间和口径。', cards, 'market-tools') +
      tradeCalculator() +
      `<section class="hub-section economy-note"><div class="economy-note-icon">${icon('calculator')}</div><div><p class="eyebrow"><span class="eyebrow-mark"></span> PRICE SAFETY</p><h2>价格只作决策参考</h2><p>我们没有把第三方接口密钥放入浏览器，也没有从官方游戏客户端读取账号数据。实时行情接入需要先确认 API 授权、服务端托管、用量成本和更新策略。</p><a href="${orzice}/work/" target="_blank" rel="noopener noreferrer">查看接口开通说明 ${icon('arrow')}</a></div></section>`;
  }

  function archivePage() {
    const cards = [
      featureCard({ icon: 'clipboard', title: 'S12 赛季任务入口', description: '该来源链接目前指向 S12 页面；进入后请先核对当前赛季，旧赛季任务不可默认沿用。', href: `${orzice}/v/task_s12`, source: '小涛查 · 第三方', tags: ['来源页标注 S12', '需核对版本'] }),
      featureCard({ icon: 'list', title: '部门任务', description: '按战术、战斗、后勤、医疗、研发等部门继续查找任务入口。', href: `${orzice}/v/task_dept/tactical`, source: '小涛查 · 第三方', tags: ['部门分类', '任务进度参考'] }),
      featureCard({ icon: 'box', title: '收藏品图鉴', description: '查找收藏品名称、分类与相关获取资料。物品来源与价值请以游戏内和页面更新时间为准。', href: `${thgl}/db/collectibles`, source: 'TH.GL · 第三方', tags: ['收藏品', '数据库'] }),
      featureCard({ icon: 'shield', title: '钥匙卡与房间', description: '按地图查找钥匙卡和对应房间资料，再从地图入口核对位置。', href: `${thgl}/db/keycards`, source: 'TH.GL · 第三方', tags: ['钥匙卡', '地图关联'] }),
      featureCard({ icon: 'spark', title: '钓鱼与鱼饵图鉴', description: '浏览鱼类、鱼饵及相关收集内容。活动或赛季机制变化时请复核来源。', href: `${orzice}/v/fishing`, source: '小涛查 · 第三方', tags: ['图鉴', '收集进度'] }),
      featureCard({ icon: 'clipboard', title: '摩斯密码教程', description: '查看公开解码教程；不要将每日未核对的密码当作长期固定内容。', href: `${orzice}/v/morse`, source: '小涛查 · 第三方', tags: ['解码教程', '公开攻略'] }),
      featureCard({ icon: 'list', title: '物品数据库与资料', description: '按武器、配件、弹药、装备、消耗品等分类检索公开资料。', href: `${thgl}/db`, source: 'TH.GL · 第三方', tags: ['多分类', '可搜索'] }),
      featureCard({ icon: 'clipboard', title: '本机行动清单', description: '记录自己的赛前检查项目，勾选状态保存在当前浏览器，不上传账号或同步到其他设备。', href: '#personal-checklist', source: 'IKIVIY 本机工具', external: false, tags: ['本机保存', '可自定义'] })
    ];
    return header('03', 'MISSION ARCHIVE', '任务图鉴', '赛季任务、部门目标、收藏品与门禁资料按用途归类。个人勾选仅保存在当前设备。', ['任务与收集', '资料可追来源', '个人进度本机保存']) +
      sectionBlock('任务与物品资料', '第三方内容以其最新页面为准；IKIVIY 暂不伪造未核验的实时任务。', cards, 'archive-catalog') +
      checklistModule();
  }

  function routeNotesModule() {
    return `<section class="hub-section local-module" id="route-notes"><div class="hub-section-heading"><div><p class="eyebrow"><span class="eyebrow-mark"></span> PERSONAL ROUTE NOTES</p><h2>行动路线备忘</h2></div><p>自己记录地图路线或小队计划。笔记仅保存在本机，不包含官方坐标数据。</p></div>
      <div class="module-panel route-notes-panel"><form class="inline-add-form route-note-form" data-route-form><label class="visually-hidden" for="route-note-map">地图</label><select id="route-note-map" name="map" aria-label="选择地图">${mapData.map(map => `<option value="${map.name}">${map.name}</option>`).join('')}</select><label class="visually-hidden" for="route-note-title">路线标题</label><input id="route-note-title" name="title" maxlength="50" placeholder="路线名称，如：低风险搜集" autocomplete="off"><button type="submit">保存路线</button><label class="visually-hidden" for="route-note-text">路线说明</label><textarea id="route-note-text" name="note" maxlength="500" placeholder="记录区域顺序、撤离备选和队伍分工…"></textarea></form><div class="route-note-list" data-route-list></div><p class="local-data-note">最多保存 50 条；请勿把它当作官方点位或实时地图标注。</p></div></section>`;
  }

  function tacticsPage() {
    const cards = [
      featureCard({ icon: 'calculator', title: '战备预算计算器', description: '手动录入枪械、护甲、弹药等当前成本，自动求和并对照预算上限。不会猜价格，也不调用交易行。', href: '#kit-calculator', source: 'IKIVIY 本机工具', external: false, tags: ['自动合计', '本机保存'] }),
      featureCard({ icon: 'target', title: '官方地图与模式切换', description: '进入官方地图工具，核对点位、楼层与模式信息。具体覆盖由官方页面展示。', href: officialMap, source: '腾讯官方工具', tags: ['官方入口', '多模式地图'] }),
      featureCard({ icon: 'shield', title: '干员与技能花费', description: '查看干员技能购买花费和黑潮爆破相关整理，版本变动请回到来源页面核对。', href: `${orzice}/v/bd_agent`, source: '小涛查 · 第三方', tags: ['干员技能', '黑潮爆破'] }),
      featureCard({ icon: 'chart', title: '黑潮对局经济', description: '查看初始资金、击败奖励与对局经济规则整理，具体数值以页面更新为准。', href: `${orzice}/v/bd_reward`, source: '小涛查 · 第三方', tags: ['模式经济', '规则参考'] }),
      featureCard({ icon: 'bullet', title: '弹药穿甲对照', description: '打开弹药与护甲资料入口；伤害和穿透参数应按版本、部位及实际规则核验。', href: `${thgl}/ammo-chart`, source: 'TH.GL · 第三方', tags: ['弹药资料', '外部计算器'] }),
      featureCard({ icon: 'target', title: 'TTK 计算器', description: '外部站点提供基于武器、弹药、护甲和距离的计算器。结果依赖其数据与公式，不作为游戏内实测。', href: `${thgl}/ttk-calculator`, source: 'TH.GL · 第三方', tags: ['理论估算', '核对参数'] }),
      featureCard({ icon: 'box', title: '装备与配件资料', description: '查阅装备、武器、配件与弹药分类，再回改枪图鉴筛选现有方案。', href: `${thgl}/db`, source: 'TH.GL · 第三方', tags: ['装备库', '配件库'] }),
      featureCard({ icon: 'clipboard', title: '本机行动清单', description: '整理出发前检查项与行动目标，勾选状态只保存在当前设备，不上传到服务器。', href: '#personal-checklist', source: 'IKIVIY 本机工具', external: false, tags: ['本机保存', '复盘规划'] })
    ];
    return header('04', 'TACTICAL WORKSHOP', '战术工具', '把预算、配装规划与战斗资料放在一个入口。外部计算器会标明来源；IKIVIY 本地工具只计算你输入的数字。', ['不推断隐藏数据', '预算可自定义', '手机可操作']) +
      sectionBlock('配装与战斗参考', '理论值、社区数据与游戏内实测是不同口径，请勿混为一谈。', cards, 'tactical-tools') +
      kitCalculator() + checklistModule();
  }

  function tradeCalculator() {
    return `<section class="hub-section local-module" id="net-calculator"><div class="hub-section-heading"><div><p class="eyebrow"><span class="eyebrow-mark"></span> LOCAL MARKET ESTIMATE</p><h2>寄售净收益速算</h2></div><p>手动输入已核对的价格和费用。工具不连接交易行，也不预测成交。</p></div>
      <div class="module-panel trade-panel"><div class="trade-fields"><label>预估成交价<input type="number" min="0" step="1" inputmode="decimal" data-trade-field="sale" placeholder="0"></label><label>材料／采购成本<input type="number" min="0" step="1" inputmode="decimal" data-trade-field="cost" placeholder="0"></label><label>手续费与上架费用<input type="number" min="0" step="1" inputmode="decimal" data-trade-field="fees" placeholder="0"></label></div><div class="trade-result"><div><span class="module-kicker">ESTIMATED NET</span><strong data-trade-net>—</strong><small data-trade-margin>填写成交价和成本开始计算</small></div><span class="trade-equation">成交价 − 成本 − 费用</span></div><p class="local-data-note">估算公式只使用你输入的数字；实际成交价、绑定状态、手续费和上架规则请以游戏内为准。</p></div></section>`;
  }

  function checklistModule() {
    return `<section class="hub-section local-module" id="personal-checklist"><div class="hub-section-heading"><div><p class="eyebrow"><span class="eyebrow-mark"></span> PERSONAL CHECKLIST</p><h2>本机行动清单</h2></div><p>默认项目只是通用检查提示，可删除或添加。勾选与自定义项目保存在这台设备。</p></div>
      <div class="module-panel checklist-panel"><div class="module-panel-head"><div><span class="module-kicker">BEFORE DEPLOYMENT</span><h3>出发前检查</h3></div><button class="quiet-action" type="button" data-checklist-reset>恢复通用清单</button></div>
      <form class="inline-add-form" data-checklist-form><label class="visually-hidden" for="checklist-new-item">添加清单项目</label><input id="checklist-new-item" name="item" maxlength="90" placeholder="添加自己的检查项目…" autocomplete="off"><button type="submit">添加项目</button></form>
      <ul class="checklist-items" data-checklist-list aria-label="个人行动清单"></ul><p class="local-data-note">只保存在本机浏览器，不会提交到服务器。</p></div></section>`;
  }

  function kitCalculator() {
    return `<section class="hub-section local-module" id="kit-calculator"><div class="hub-section-heading"><div><p class="eyebrow"><span class="eyebrow-mark"></span> LOCAL KIT PLANNER</p><h2>战备预算计算器</h2></div><p>把游戏内看到的价格填进来，页面只做加总。不含实时价格、手续费推断或所谓最佳配装。</p></div>
      <div class="calculator-layout"><div class="module-panel kit-panel"><div class="module-panel-head"><div><span class="module-kicker">LOADOUT COST</span><h3>配装清单</h3></div><button class="quiet-action" type="button" data-kit-clear>清空记录</button></div>
      <form class="inline-add-form kit-add-form" data-kit-form><label class="visually-hidden" for="kit-new-name">费用项目名称</label><input id="kit-new-name" name="name" maxlength="48" placeholder="项目，如：护甲或弹药" autocomplete="off"><label class="visually-hidden" for="kit-new-cost">项目费用</label><input id="kit-new-cost" name="cost" type="number" min="0" step="1" inputmode="decimal" placeholder="费用"><button type="submit">加入</button></form>
      <div class="kit-items" data-kit-list aria-label="配装费用项目"></div><p class="local-data-note">输入内容仅保存在当前浏览器。未填金额不计入合计。</p></div>
      <aside class="budget-panel"><span class="budget-overline">预算控制台 <span>LOCAL / ESTIMATE</span></span><label for="kit-budget">本局预算上限</label><div class="budget-input-wrap"><input id="kit-budget" type="number" min="0" step="1" inputmode="decimal" placeholder="选填"><span>哈夫币</span></div><div class="budget-total"><small>已填写配装成本</small><strong data-kit-total>0</strong></div><div class="budget-status" data-kit-status aria-live="polite">添加项目或填写价格开始估算</div><div class="budget-track" aria-hidden="true"><span data-budget-fill></span></div><p>计算结果仅反映你输入的数据。请在游戏内核实价格、装备状态与交易费用。</p></aside></div></section>`;
  }

  const pages = {
    maps: mapsPage,
    market: marketPage,
    archive: archivePage,
    tactics: tacticsPage
  };

  const pageCopy = {
    armory: { heroTitle: '三角洲改枪码图鉴', caption: 'WEAPON LIBRARY · 改装方案与完整代码', strapline: '实战方案 · 枪械档案 · 一键复制', edition: '改枪码与枪械图鉴' },
    maps: { heroTitle: '三角洲行动工具站', caption: 'MAP INTEL · 官方与玩家地图入口', strapline: '地图预览 · 互动点位 · 行动路线备忘', edition: '地图情报与行动路线' },
    market: { heroTitle: '三角洲行动工具站', caption: 'MARKET INTEL · 来源数据与本机估算', strapline: '行情入口 · 制造参考 · 寄售收益速算', edition: '物资市场与制造参考' },
    archive: { heroTitle: '三角洲行动工具站', caption: 'MISSION ARCHIVE · 任务与收集资料', strapline: '赛季任务 · 收藏资料 · 本机行动清单', edition: '任务资料与收集图鉴' },
    tactics: { heroTitle: '三角洲行动工具站', caption: 'TACTICAL WORKSHOP · 资料与规划工具', strapline: '战备预算 · 弹药参考 · 行动复盘', edition: '战术规划与战斗资料' }
  };

  function pageFromUrl() {
    if (new URLSearchParams(location.hash.slice(1)).has('build')) return 'armory';
    const candidate = new URL(location.href).searchParams.get('page');
    return allowedPages.has(candidate) ? candidate : 'armory';
  }

  function setPage(page, { updateUrl = false, focus = false } = {}) {
    const selected = allowedPages.has(page) ? page : 'armory';
    if (updateUrl) {
      const url = new URL(location.href);
      if (selected === 'armory') url.searchParams.delete('page');
      else url.searchParams.set('page', selected);
      url.hash = '';
      history.pushState({ page: selected }, '', url);
    }
    navItems.forEach(item => {
      if (item.dataset.page === selected) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    const isArmory = selected === 'armory';
    armory.hidden = !isArmory;
    toolHub.hidden = isArmory;
    if (!isArmory) {
      pageContent.innerHTML = pages[selected]();
      setupLocalModules();
    } else {
      pageContent.replaceChildren();
    }
    document.body.dataset.portalPage = selected;
    const copy = pageCopy[selected];
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) heroTitle.textContent = copy.heroTitle;
    const heroCaption = document.getElementById('stage-caption');
    if (heroCaption) heroCaption.textContent = copy.caption;
    const heroStrapline = document.querySelector('.stage-copy > p');
    if (heroStrapline) heroStrapline.textContent = copy.strapline;
    const editionLabel = document.querySelector('.edition-label');
    if (editionLabel) editionLabel.textContent = copy.edition;
    document.dispatchEvent(new CustomEvent('ikiviy:pagechange', { detail: { page: selected } }));
    const descriptions = {
      armory: 'IKIVIY 三角洲改枪码图鉴：按枪械、评级与玩法筛选枪械方案，并直接复制完整改枪码。',
      maps: '三角洲行动地图情报：官方地图工具入口、地图预览与本机路线备忘。',
      market: '三角洲行动物资市场：行情入口、制造参考与本机成本估算工具。',
      archive: '三角洲行动任务与物品图鉴：赛季任务、钥匙卡、收藏品与本机行动清单。',
      tactics: '三角洲行动战术工具：枪械资料、弹药对照与本机战备预算规划。'
    };
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = descriptions[selected];
    document.title = isArmory ? 'IKIVIY 三角洲改枪码图鉴 · 枪械与方案' : `IKIVIY 三角洲工具站 · ${navItems.find(item => item.dataset.page === selected)?.textContent.trim() || '工具'}`;
    if (!isArmory) pageContent.querySelectorAll('.feature-card-image img').forEach(image => image.addEventListener('error', () => image.closest('.feature-card-image')?.classList.add('map-preview-unavailable'), { once: true }));
    if (focus) {
      const heading = isArmory ? document.getElementById('armory-title') : document.getElementById('hub-title');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
    }
  }

  function safeRead(key, fallback) {
    try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
    catch (_) { return fallback; }
  }

  function safeWrite(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }

  const defaultChecks = [
    { id: 'loadout', text: '确认携带正确模式的改枪方案' },
    { id: 'ammo', text: '确认弹药口径与弹匣容量' },
    { id: 'armor', text: '检查护甲、胸挂与背包' },
    { id: 'medical', text: '检查医疗品与战术道具' },
    { id: 'keycard', text: '需要时确认钥匙卡与耐久' },
    { id: 'route', text: '确定本局目标与备选撤离路线' }
  ];

  function getChecklistItems() {
    const stored = safeRead('ikiviy-personal-checklist-v1', null);
    if (!Array.isArray(stored)) return defaultChecks.map(item => ({ ...item, done: false }));
    return stored.filter(item => item && typeof item.text === 'string' && item.text.trim()).slice(0, 100).map((item, index) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 64) : `check-${index}`,
      text: item.text.trim().slice(0, 90), done: Boolean(item.done)
    }));
  }

  function renderChecklist() {
    const list = pageContent.querySelector('[data-checklist-list]');
    if (!list) return;
    const items = getChecklistItems();
    list.replaceChildren();
    items.forEach((item, index) => {
      if (!item || typeof item.text !== 'string' || !item.text.trim()) return;
      const row = document.createElement('li');
      row.className = 'checklist-row';
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox'; checkbox.checked = Boolean(item.done); checkbox.dataset.checkIndex = String(index);
      const text = document.createElement('span'); text.textContent = item.text; label.append(checkbox, text);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'checklist-remove'; remove.dataset.removeCheck = String(index); remove.setAttribute('aria-label', `删除项目：${item.text}`); remove.textContent = '×';
      row.append(label, remove); list.append(row);
    });
  }

  function setupChecklist() {
    const form = pageContent.querySelector('[data-checklist-form]');
    const list = pageContent.querySelector('[data-checklist-list]');
    if (!form || !list) return;
    renderChecklist();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const input = form.querySelector('[name="item"]');
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      const items = getChecklistItems();
      if (items.length >= 100) { input.setCustomValidity('最多添加 100 项'); input.reportValidity(); input.setCustomValidity(''); return; }
      items.push({ id: `custom-${Date.now()}`, text: text.slice(0, 90), done: false });
      safeWrite('ikiviy-personal-checklist-v1', items);
      input.value = ''; renderChecklist(); input.focus();
    });
    list.addEventListener('change', event => {
      const index = Number(event.target.dataset.checkIndex);
      if (!Number.isInteger(index)) return;
      const items = getChecklistItems();
      if (items[index]) { items[index].done = event.target.checked; safeWrite('ikiviy-personal-checklist-v1', items); }
    });
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-check]');
      if (!button) return;
      const items = getChecklistItems();
      items.splice(Number(button.dataset.removeCheck), 1);
      safeWrite('ikiviy-personal-checklist-v1', items); renderChecklist();
    });
    pageContent.querySelector('[data-checklist-reset]').addEventListener('click', () => {
      safeWrite('ikiviy-personal-checklist-v1', defaultChecks.map(item => ({ ...item, done: false })));
      renderChecklist();
    });
  }

  function normalizeKitItems(input) {
    if (!Array.isArray(input)) return [];
    return input.filter(item => item && typeof item.name === 'string').slice(0, 40).map((item, index) => ({
      id: typeof item.id === 'string' ? item.id.slice(0, 64) : `kit-${index}`,
      name: item.name.trim().slice(0, 48),
      cost: item.cost === '' || item.cost === null ? '' : Number.isFinite(Number(item.cost)) && Number(item.cost) >= 0 ? String(Math.round(Number(item.cost))) : ''
    })).filter(item => item.name);
  }

  function updateKitTotal() {
    const items = normalizeKitItems(safeRead('ikiviy-kit-plan-v1', []));
    const total = items.reduce((sum, item) => sum + (item.cost === '' ? 0 : Number(item.cost)), 0);
    const budgetField = pageContent.querySelector('#kit-budget');
    const budget = budgetField?.value === '' ? null : Number(budgetField?.value);
    const totalNode = pageContent.querySelector('[data-kit-total]');
    const status = pageContent.querySelector('[data-kit-status]');
    const fill = pageContent.querySelector('[data-budget-fill]');
    totalNode.textContent = new Intl.NumberFormat('zh-CN').format(total);
    if (budget === null || !Number.isFinite(budget) || budget <= 0) {
      status.textContent = budget === 0 ? '预算为 0；请调整预算或清除上限' : '添加项目或填写预算上限开始估算';
      status.dataset.state = budget === 0 && total > 0 ? 'over' : 'neutral';
      fill.style.width = budget === 0 && total > 0 ? '100%' : '0%';
    } else if (total > budget) {
      status.textContent = `超出预算 ${new Intl.NumberFormat('zh-CN').format(total - budget)} 哈夫币`;
      status.dataset.state = 'over'; fill.style.width = '100%';
    } else {
      status.textContent = `预算余量 ${new Intl.NumberFormat('zh-CN').format(budget - total)} 哈夫币`;
      status.dataset.state = 'within'; fill.style.width = `${Math.min(100, total / budget * 100)}%`;
    }
  }

  function renderKitItems() {
    const list = pageContent.querySelector('[data-kit-list]');
    if (!list) return;
    const items = normalizeKitItems(safeRead('ikiviy-kit-plan-v1', []));
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('p'); empty.className = 'kit-empty'; empty.textContent = '还没有费用项目。先添加一项，或直接填入已知价格。'; list.append(empty);
    }
    items.forEach((item, index) => {
      const row = document.createElement('div'); row.className = 'kit-item';
      const label = document.createElement('label'); label.className = 'kit-item-label'; label.textContent = item.name; label.htmlFor = `kit-cost-${index}`;
      const input = document.createElement('input'); input.id = `kit-cost-${index}`; input.type = 'number'; input.min = '0'; input.step = '1'; input.inputMode = 'decimal'; input.placeholder = '输入价格'; input.value = item.cost; input.dataset.kitCost = String(index); input.setAttribute('aria-label', `${item.name}费用`);
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'checklist-remove'; remove.dataset.removeKit = String(index); remove.setAttribute('aria-label', `删除 ${item.name}`); remove.textContent = '×';
      row.append(label, input, remove); list.append(row);
    });
    updateKitTotal();
  }

  function setupKitCalculator() {
    const form = pageContent.querySelector('[data-kit-form]');
    const list = pageContent.querySelector('[data-kit-list]');
    const budget = pageContent.querySelector('#kit-budget');
    if (!form || !list || !budget) return;
    if (!Array.isArray(safeRead('ikiviy-kit-plan-v1', null))) safeWrite('ikiviy-kit-plan-v1', []);
    renderKitItems();
    budget.value = safeRead('ikiviy-kit-budget-v1', '');
    updateKitTotal();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const nameInput = form.querySelector('[name="name"]');
      const costInput = form.querySelector('[name="cost"]');
      const name = nameInput.value.trim();
      if (!name) { nameInput.focus(); return; }
      const items = normalizeKitItems(safeRead('ikiviy-kit-plan-v1', []));
      if (items.length >= 40) { nameInput.setCustomValidity('最多添加 40 项'); nameInput.reportValidity(); nameInput.setCustomValidity(''); return; }
      const rawCost = costInput.value;
      const cost = rawCost === '' ? '' : Number(rawCost) >= 0 ? String(Math.round(Number(rawCost))) : '';
      items.push({ id: `kit-${Date.now()}`, name, cost });
      safeWrite('ikiviy-kit-plan-v1', items);
      nameInput.value = ''; costInput.value = ''; renderKitItems(); nameInput.focus();
    });
    list.addEventListener('input', event => {
      if (!event.target.matches('[data-kit-cost]')) return;
      const items = normalizeKitItems(safeRead('ikiviy-kit-plan-v1', []));
      const index = Number(event.target.dataset.kitCost);
      if (items[index]) { items[index].cost = event.target.value === '' ? '' : String(Math.max(0, Number(event.target.value))); safeWrite('ikiviy-kit-plan-v1', items); updateKitTotal(); }
    });
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-kit]');
      if (!button) return;
      const items = normalizeKitItems(safeRead('ikiviy-kit-plan-v1', [])); items.splice(Number(button.dataset.removeKit), 1);
      safeWrite('ikiviy-kit-plan-v1', items); renderKitItems();
    });
    budget.addEventListener('input', () => {
      const value = budget.value === '' ? '' : String(Math.max(0, Number(budget.value)));
      safeWrite('ikiviy-kit-budget-v1', value); updateKitTotal();
    });
    pageContent.querySelector('[data-kit-clear]').addEventListener('click', () => {
      safeWrite('ikiviy-kit-plan-v1', []); safeWrite('ikiviy-kit-budget-v1', ''); budget.value = ''; renderKitItems();
    });
  }

  function setupRouteNotes() {
    const form = pageContent.querySelector('[data-route-form]');
    const list = pageContent.querySelector('[data-route-list]');
    if (!form || !list) return;
    const normalize = () => {
      const entries = safeRead('ikiviy-route-notes-v1', []);
      return Array.isArray(entries) ? entries.filter(item => item && typeof item.title === 'string' && typeof item.note === 'string').slice(0, 50).map((item, index) => ({
        id: typeof item.id === 'string' ? item.id.slice(0, 64) : `route-${index}`,
        map: mapData.some(map => map.name === item.map) ? item.map : mapData[0].name,
        title: item.title.trim().slice(0, 50), note: item.note.trim().slice(0, 500), savedAt: Number.isFinite(item.savedAt) ? item.savedAt : 0
      })).filter(item => item.title || item.note) : [];
    };
    const paint = () => {
      list.replaceChildren();
      const entries = normalize();
      if (!entries.length) {
        const empty = document.createElement('p'); empty.className = 'kit-empty'; empty.textContent = '还没有保存路线。可以先记下本局目标与备选计划。'; list.append(empty); return;
      }
      entries.forEach((entry, index) => {
        const card = document.createElement('article'); card.className = 'route-note-card';
        const head = document.createElement('div'); head.className = 'route-note-card-head';
        const title = document.createElement('h3'); title.textContent = entry.title || '未命名路线';
        const map = document.createElement('span'); map.textContent = entry.map;
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'checklist-remove'; remove.dataset.removeRoute = String(index); remove.setAttribute('aria-label', `删除路线：${entry.title}`); remove.textContent = '×';
        head.append(title, map, remove);
        const note = document.createElement('p'); note.textContent = entry.note || '暂无路线说明';
        card.append(head, note); list.append(card);
      });
    };
    paint();
    form.addEventListener('submit', event => {
      event.preventDefault();
      const titleField = form.querySelector('[name="title"]');
      const noteField = form.querySelector('[name="note"]');
      const title = titleField.value.trim(); const note = noteField.value.trim();
      if (!title && !note) { titleField.focus(); return; }
      const entries = normalize();
      if (entries.length >= 50) { titleField.setCustomValidity('最多保存 50 条路线'); titleField.reportValidity(); titleField.setCustomValidity(''); return; }
      entries.unshift({ id: `route-${Date.now()}`, map: form.querySelector('[name="map"]').value, title: title.slice(0, 50), note: note.slice(0, 500), savedAt: Date.now() });
      safeWrite('ikiviy-route-notes-v1', entries); form.reset(); paint(); titleField.focus();
    });
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-route]'); if (!button) return;
      const entries = normalize(); entries.splice(Number(button.dataset.removeRoute), 1); safeWrite('ikiviy-route-notes-v1', entries); paint();
    });
  }

  function setupTradeCalculator() {
    const fields = [...pageContent.querySelectorAll('[data-trade-field]')];
    if (!fields.length) return;
    const key = 'ikiviy-trade-estimate-v1';
    const storedData = safeRead(key, {});
    const stored = storedData && typeof storedData === 'object' && !Array.isArray(storedData) ? storedData : {};
    fields.forEach(field => { field.value = typeof stored[field.dataset.tradeField] === 'string' ? stored[field.dataset.tradeField] : ''; });
    const update = () => {
      const values = Object.fromEntries(fields.map(field => [field.dataset.tradeField, field.value]));
      safeWrite(key, values);
      const netNode = pageContent.querySelector('[data-trade-net]');
      const marginNode = pageContent.querySelector('[data-trade-margin]');
      const sale = values.sale === '' ? null : Number(values.sale);
      const cost = values.cost === '' ? null : Number(values.cost);
      const fees = values.fees === '' ? 0 : Number(values.fees);
      if (sale === null || cost === null || !Number.isFinite(sale) || !Number.isFinite(cost) || !Number.isFinite(fees) || sale < 0 || cost < 0 || fees < 0) {
        netNode.textContent = '—'; marginNode.textContent = '请填写不小于 0 的有效数字'; netNode.dataset.state = 'neutral'; return;
      }
      const net = sale - cost - fees;
      if (!Number.isFinite(net)) { netNode.textContent = '—'; marginNode.textContent = '数值超出可计算范围'; netNode.dataset.state = 'neutral'; return; }
      netNode.textContent = `${net < 0 ? '−' : ''}${new Intl.NumberFormat('zh-CN').format(Math.abs(net))} 哈夫币`;
      marginNode.textContent = sale > 0 ? `预估净利率 ${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(net / sale * 100)}%` : `预估净收益 ${new Intl.NumberFormat('zh-CN').format(net)} 哈夫币`;
      netNode.dataset.state = net < 0 ? 'loss' : 'profit';
    };
    fields.forEach(field => field.addEventListener('input', update));
    update();
  }

  function setupLocalModules() {
    setupRouteNotes();
    setupChecklist();
    setupKitCalculator();
    setupTradeCalculator();
  }

  navItems.forEach(item => item.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPage(item.dataset.page, { updateUrl: true, focus: event.detail === 0 });
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  document.querySelectorAll('[data-home-link]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPage('armory', { updateUrl: true, focus: event.detail === 0 });
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  window.addEventListener('popstate', () => setPage(pageFromUrl()));
  document.addEventListener('click', event => {
    const jump = event.target.closest('a[href^="#"]');
    if (!jump || jump.classList.contains('portal-nav-item')) return;
    const target = document.querySelector(jump.getAttribute('href'));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });

  setPage(pageFromUrl());
})();
