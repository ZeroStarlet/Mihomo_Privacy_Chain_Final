/* Mihomo 配置覆写脚本 — 最终修订版 2026-12（AI / All 独立模式、仅 VPS 测速、Fail-Closed）
 * 建议 Mihomo >= 1.19.27（使用 empty-fallback: REJECT），不是旧版 Clash 内核。
 * 用法：整份替换原 JavaScript 覆写脚本；修改下方设置后重新生成配置。
 * 注意：规则模式的 DIRECT 是有意直连。TUN 不等于系统级断网保护。
 * 浏览器还需禁用独立安全 DNS 并限制/禁用 WebRTC；系统需防 IPv6 绕行及断线泄漏。
 */

// ==================== 0. 用户设置 ====================
// 只填写域名或 +.域名（包含全部子域名），不填 URL、端口或任意通配符。
// 原 example.com / example.org / test.com / test.org 是示例，默认移除。
const BYPASS_DOMAINS = [];
const FORCE_PROXY_DOMAINS = ["aitun.xin"];

const SETTINGS = {
  ICON_BASE: "https://cdn.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/",
  GEOIP_URL: "https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geoip.dat",
  GEOSITE_URL: "https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat",
  REGION_ORDER: ["HK", "TW", "SG", "JP", "KR", "AS", "US"],
  // AI 允许所有非明确排除地区的正常节点（含 Other/未识别地区）。
  // 不根据名称判断出口 IP 类型；只排除被唯一识别为 HK 的节点。
  // 多地区中转或未识别名称可能实际是香港出口，需手动确认实际出口。
  AI_EXCLUDED_REGIONS: ["HK"],
  // false（默认）：保持原 AI 策略，保留 BetterFB - ai / URL Test - ai / 手动节点。
  // true：AI 仅保留 REJECT（第一项、默认项）及具体代理节点，不自动切换。
  // 手动节点宕机时请求失败；节点被删除且原名称不再存在时回退 REJECT。
  // 不主动把仍存在但离线的节点改选 REJECT；节点恢复后可继续使用原节点。
  // 该开关仅控制 ai 分组；链式代理开关独立控制 AI 规则及 DNS。
  AI_STRICT_MANUAL_MODE: false,
  // ===== AI 静态链式代理 =====
  // false：关闭链式代理；true：本机 -> ai 所选节点 -> 链式代理 -> AI 服务。
  // 如需禁止第一跳自动换节点，可同时打开 AI_STRICT_MANUAL_MODE。
  // 链式代理失效时不回退至 VPS 单跳、main 或 DIRECT。
  AI_CHAIN_ENABLED: false,
  // ===== All 静态链式代理（与 AI 共用下方 CHAIN_PROXY） =====
  // false：保留 All 自动测速及手动选择的原有行为。
  // true：All 仅保留 REJECT（第一项、默认项）及具体节点；宕机不自动切换。
  ALL_STRICT_MANUAL_MODE: false,
  // false：保持原 All 出口；true：本机 -> All 所选节点 -> 链式代理 -> 目标服务。
  // 启用后 main / GLOBAL 内原 All 入口替换为 All-Chain-Exit。
  // main 选择该出口时，普通公网 DoH 也随 main 经过链式代理。
  // 其他地区、AI / tg 的独立选项及原有 DIRECT 规则不会被全部强制改走链式代理。
  // 两条链式代理独立，无互相回退；严格模式与链式开关相互独立。
  // 任一链式代理或严格模式开启时均强制拒绝应用 UDP，防止不支持 UDP 的出站导致规则绕行。
  ALL_CHAIN_ENABLED: false,
  // AI 和 All 共享一份链式代理参数，不需要重复填写。
  // BetterFB / URL Test 仅检测第一跳 VPS，不检测第二跳。
  CHAIN_PROXY: {
    TYPE: "socks5", // socks5 / http / https（必须与供应商实际协议一致）
    SERVER: "",     // 链式代理连接地址（优先 IPv4，也支持域名；不是出口 IP 除非它就是连接地址）
    PORT: 0,        // 链式代理端口，1~65535
    USERNAME: "",   // 用户名，IP 白名单认证时可与 PASSWORD 一同留空
    PASSWORD: "",   // 密码（仅在本机填写，不要分享填写后的脚本和生成配置）
    TLS_SERVER_NAME: "", // 仅 https 可选；按供应商证书域名填写，默认校验 SERVER
    // 可选：额外需要强制走链式代理的域名（含子域名）。
    // AI 链开启时归 AI 链（两者同时开启也一样）；仅 All 链开启时归 All 链。
    // 测试时可临时填写 "api.ipify.org"。
    EXTRA_DOMAINS: []
  },
  // true: 不再对国内公网流量直连；手动 BYPASS 也不生效，只保留私网直连。
  PROXY_ALL_PUBLIC_TRAFFIC: false,
  // true: 保留原订阅中有限的域名/IP/规则集直连规则。隐私优先默认不信任它们。
  PRESERVE_SUBSCRIPTION_DIRECT_RULES: false,
  // true: 拒绝进入 Mihomo 的所有应用 UDP（DNS hijack 在路由前处理）。
  // 会影响 QUIC、游戏、语音视频、NTP 等；false 仍拒绝常见 STUN/TURN 端口及域名。
  // 任一链式代理或严格手动模式为 true 时强制拦截应用 UDP，即使这里设置为 false。
  BLOCK_ALL_APP_UDP: true,
  // 可选：只为私有域名指定可信局域网 DNS，如 "192.168.1.1"。默认不外发私有名称。
  // 这不是公网 DNS 的备用服务器。填写后属于主动授权的本地明文 DNS 例外。
  LAN_DNS: "",
  // 可选：精确、可信静态 hosts，用于局域网设备等。默认不继承订阅 hosts。
  LOCAL_HOSTS: {},
  // 保留原脚本两项应用兼容功能；Google Play 别名默认关闭，避免不必要的改写。
  GOOGLE_PLAY_HOST_ALIAS: false,
  BLOCK_BILIBILI_PCDN: true,
  // 普通公网 DNS 走 main；AI 链或 AI 严格模式启用时，AI DNS 使用同一 AI 出口。
  // 仅填写 HTTPS DoH URL，以 #main 结尾；不接受 system、明文或证书校验关闭参数。
  PUBLIC_DOH: ["https://1.1.1.1/dns-query#main", "https://8.8.8.8/dns-query#main"],
  // 建立代理之前无法通过该代理解析其自身服务器域名。此处仅作加密引导例外。
  // 如果节点、订阅下载域名都使用静态 IP/可信 hosts，可进一步减少引导查询。
  // 引导 DoH 必须使用 IPv4 字面量、HTTPS、不带 # 出口参数。
  BOOTSTRAP_DOH: ["https://223.5.5.5/dns-query", "https://1.12.12.12/dns-query"],
  TEST_URL: "https://www.gstatic.com/generate_204",
  URL_TEST_EXTRA: { hidden: true, interval: 300, tolerance: 50, lazy: true,
    timeout: 5000, "max-failed-times": 3, "expected-status": 204 },
  BETTER_FB_EXTRA: { hidden: true, interval: 300, tolerance: 200, lazy: true,
    timeout: 5000, "max-failed-times": 3, "expected-status": 204 },
  FILTER_REGEX: /剩余(?:流量|带宽|天数)|(?:流量|带宽)剩余|流量重置|套餐到期|订阅到期|到期时间|过期时间|距离重置|订阅地址|订阅链接|购买套餐|续费提醒|官方网站|官网地址|客服邮箱|联系客服|邀请返利|加入(?:群组|频道)|防止失联|(?:^|\s)(?:traffic left|expire date|subscription expires)(?:\s|$)/i
};

// ==================== 1. 基础工具 ====================
const list = v => Array.isArray(v) ? v : [];
const object = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const uniq = v => [...new Set(v.filter(Boolean))];
const escapeRegex = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const BUILTIN = ["DIRECT", "REJECT", "REJECT-DROP", "PASS", "PASS-RULE", "COMPATIBLE", "GLOBAL"];
const UNSAFE_TYPES = ["direct", "compatible", "reject", "reject-drop", "rejectdrop", "pass", "pass-rule", "passrule", "dns", "rematch"];
// [链式] 为保留命名前缀；本版不再按 VPS 生成独立链式节点。
const CHAIN_PREFIX = "[链式] ";
const isChainName = n => String(n).toLowerCase().startsWith(CHAIN_PREFIX.trim().toLowerCase());
const UNSAFE_TYPE_FILTER = UNSAFE_TYPES.join("|");
const AI_CHAIN_EXIT = "AI-Chain-Exit";
const ALL_CHAIN_EXIT = "All-Chain-Exit";
const RESERVED_GROUPS = [AI_CHAIN_EXIT, ALL_CHAIN_EXIT, "main", "All", "ai", "tg", "info", "Other", ...SETTINGS.REGION_ORDER,
  ...["All", "ai", "Other", ...SETTINGS.REGION_ORDER].flatMap(n => [`URL Test - ${n}`, `BetterFB - ${n}`])];
const RESERVED = new Set([...BUILTIN, ...RESERVED_GROUPS].map(n => n.toLowerCase()));
const isProxy = p => p && typeof p === "object" && typeof p.type === "string" &&
  !UNSAFE_TYPES.includes(p.type.trim().toLowerCase());
const strictEnabled = () => SETTINGS.AI_STRICT_MANUAL_MODE === true || SETTINGS.ALL_STRICT_MANUAL_MODE === true;
const isIPv4 = value => typeof value === "string" && /^\d+(?:\.\d+){3}$/.test(value) &&
  value.split(".").every(x => /^(?:0|[1-9]\d{0,2})$/.test(x) && Number(x) <= 255);
const endpointHost = value => {
  if (typeof value !== "string" || isIPv4(value)) return "";
  try { return normalizeDomain(value); } catch (_) { return ""; }
};
// 不允许自定义 DNS 意外降级到 system/明文/错误的出口，或用 # 参数关闭 TLS 校验。
function validateSettings() {
  for (const k of ["AI_STRICT_MANUAL_MODE", "ALL_STRICT_MANUAL_MODE", "AI_CHAIN_ENABLED", "ALL_CHAIN_ENABLED",
    "PROXY_ALL_PUBLIC_TRAFFIC", "PRESERVE_SUBSCRIPTION_DIRECT_RULES", "BLOCK_ALL_APP_UDP"]) {
    if (typeof SETTINGS[k] !== "boolean") throw new Error(`${k} 必须是 true 或 false（不是字符串）`);
  }
  const parseDoH = (u, suffix, ipv4Only) => {
    if (typeof u !== "string" || (suffix && !u.endsWith(suffix))) return false;
    const raw = suffix ? u.slice(0, -suffix.length) : u;
    const m = /^https:\/\/([^\s:/@?#]+)(?::([0-9]+))?\/[^\s#]*$/i.exec(raw);
    if (!m || (m[2] && (Number(m[2]) < 1 || Number(m[2]) > 65535))) return false;
    return isIPv4(m[1]) || (!ipv4Only && Boolean(endpointHost(m[1])));
  };
  for (const [k,suffix,ipv4Only] of [["PUBLIC_DOH", "#main", false], ["BOOTSTRAP_DOH", "", true]]) {
    const values = SETTINGS[k];
    if (!Array.isArray(values) || !values.length || !values.every(u => parseDoH(u, suffix, ipv4Only)))
      throw new Error(`${k} 无效：必须使用正确的 HTTPS DoH，且不得包含额外出口或 TLS 参数`);
  }
  if (typeof SETTINGS.TEST_URL !== "string" || !/^https:\/\/[^\s#]+$/i.test(SETTINGS.TEST_URL)) throw new Error("TEST_URL 必须是 HTTPS 测速地址");
}
const dohFor = target => SETTINGS.PUBLIC_DOH.map(u => u.slice(0,-5) + `#${target}`);

const normalizeDomain = raw => {
  const d = String(raw || "").trim().toLowerCase().replace(/^\+\./, "").replace(/\.$/, "");
  if (!d || d.length > 253 || !d.includes(".") || !d.split(".").every(s =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s)) || /^\d+(?:\.\d+){3}$/.test(d)) {
    throw new Error(`手动域名无效：${raw}（请填写域名，国际化域名用 punycode）`);
  }
  return d;
};
const domains = raw => uniq(raw.map(normalizeDomain));
const checkDomainLists = () => {
  const bypass = domains(BYPASS_DOMAINS), force = domains(FORCE_PROXY_DOMAINS);
  // 冲突允许存在：强制代理优先于手动直连。
  return { bypass: SETTINGS.PROXY_ALL_PUBLIC_TRAFFIC ? [] : bypass, force };
};

// 链式出口只在启用时创建，且不参与任何前置节点分组，防止自引用。
// 配置错误则明确拒绝生成；客户端可能保留旧配置，务必检查重载结果。
function prepareChain() {
  const aiEnabled = SETTINGS.AI_CHAIN_ENABLED === true;
  const allEnabled = SETTINGS.ALL_CHAIN_ENABLED === true;
  if (!aiEnabled && !allEnabled) return null;
  const r = object(SETTINGS.CHAIN_PROXY);
  const type = typeof r.TYPE === "string" ? r.TYPE.trim().toLowerCase() : "";
  if (!["socks5", "http", "https"].includes(type)) throw new Error("共享链式代理 TYPE 仅支持 socks5 / http / https");
  const rawServer = typeof r.SERVER === "string" ? r.SERVER.trim() : "";
  if (!rawServer) throw new Error("启用 AI 或 All 链式代理前，请填写 CHAIN_PROXY.SERVER");
  let server;
  if (/^\d+(?:\.\d+){3}$/.test(rawServer)) {
    if (!rawServer.split(".").every(x => /^(?:0|[1-9]\d{0,2})$/.test(x) && Number(x) <= 255)) {
      throw new Error("共享链式代理 SERVER 的 IPv4 地址无效");
    }
    server = rawServer;
  } else {
    // 不接收 URL、端口、IPv6 或通配符；本脚本已关闭 IPv6。
    if (/^\+\./.test(rawServer) || /[*\s:/@?#]/.test(rawServer)) throw new Error("共享链式代理 SERVER 必须是 IPv4 或普通域名，不含协议和端口");
    server = normalizeDomain(rawServer);
  }
  const port = typeof r.PORT === "number" ? r.PORT : (typeof r.PORT === "string" && /^\d+$/.test(r.PORT) ? Number(r.PORT) : NaN);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("共享链式代理 PORT 必须在 1~65535 之间");
  if (typeof r.USERNAME !== "string" || typeof r.PASSWORD !== "string" || Boolean(r.USERNAME) !== Boolean(r.PASSWORD)) {
    throw new Error("共享链式代理 USERNAME 与 PASSWORD 必须同时填写，或同时留空");
  }
  if (typeof r.TLS_SERVER_NAME !== "string") throw new Error("共享链式代理 TLS_SERVER_NAME 必须是字符串");
  const tlsName = r.TLS_SERVER_NAME.trim();
  if (tlsName && type !== "https") throw new Error("TLS_SERVER_NAME 仅适用于 https 链式代理");
  if (tlsName && (/^\+\./.test(tlsName) || /[*\s:/@?#]/.test(tlsName))) throw new Error("TLS_SERVER_NAME 必须是普通证书域名");
  if (!Array.isArray(r.EXTRA_DOMAINS)) throw new Error("共享链式代理 EXTRA_DOMAINS 必须是域名数组");
  const extraDomains = domains(r.EXTRA_DOMAINS);
  const makeExit = (name, dialer) => ({
    name,
    type: type === "socks5" ? "socks5" : "http", server, port,
    ...(r.USERNAME ? { username: r.USERNAME, password: r.PASSWORD } : {}),
    ...(type === "https" ? { tls: true, "skip-cert-verify": false, ...(tlsName ? { sni: normalizeDomain(tlsName) } : {}) } : {}),
    "ip-version": "ipv4", udp: false, "dialer-proxy": dialer
  });
  return {
    aiEnabled, allEnabled, server,
    nodes: [
      ...(aiEnabled ? [makeExit(AI_CHAIN_EXIT, "ai")] : []),
      ...(allEnabled ? [makeExit(ALL_CHAIN_EXIT, "All")] : [])
    ],
    // 共享域名列表只绑定一条链，AI 优先；不嵌套两条链式代理。
    extraDomains, extraExit: aiEnabled ? AI_CHAIN_EXIT : ALL_CHAIN_EXIT
  };
}

// ==================== 2. 地区识别 ====================
const REGION_DATA = [
  ["HK", "Hong_Kong.png", ["🇭🇰","香港","港岛","港島","九龍","九龙","HK","HKG","HONGKONG","HONG KONG"]],
  ["TW", "Taiwan.png", ["🇹🇼","台湾","台灣","臺灣","台北","臺北","新北","高雄","TW","TWN","TAIWAN","TAIPEI","TPE"]],
  ["SG", "Singapore.png", ["🇸🇬","新加坡","狮城","獅城","SG","SGP","SINGAPORE","SIN"]],
  ["JP", "Japan.png", ["🇯🇵","日本","东京","東京","大阪","名古屋","福冈","福岡","JP","JPN","JAPAN","TOKYO","OSAKA","NRT","HND","TYO"]],
  ["KR", "Korea.png", ["🇰🇷","韩国","韓國","韓国","首尔","首爾","仁川","KR","KOR","KOREA","SEOUL","ICN"]],
  ["AS", "Available.png", ["🇻🇳","🇹🇭","🇲🇾","🇮🇩","🇵🇭","越南","泰国","泰國","马来西亚","馬來西亞","印尼","印度尼西亚","印度尼西亞","菲律宾","菲律賓","VN","TH","MY","ID","PH","VIETNAM","THAILAND","MALAYSIA","INDONESIA","PHILIPPINES","MANILA"]],
  ["US", "United_States.png", ["🇺🇸","美国","美國","纽约","紐約","洛杉矶","洛杉磯","旧金山","舊金山","圣何塞","聖何塞","西雅图","西雅圖","芝加哥","达拉斯","達拉斯","硅谷","矽谷","美西","美东","美東","美中","美南","美北","拉斯维加斯","拉斯維加斯","LAS VEGAS","凤凰城","鳳凰城","PHOENIX","迈阿密","邁阿密","MIAMI","亚特兰大","亞特蘭大","ATLANTA","波士顿","波士頓","BOSTON","华盛顿","華盛頓","WASHINGTON DC","US","USA","UNITEDSTATES","UNITED STATES","NEWYORK","NEW YORK","LOSANGELES","LOS ANGELES","SANFRANCISCO","SAN FRANCISCO","SANJOSE","SAN JOSE","SEATTLE","CHICAGO","DALLAS","LAX","SJC","SFO"]]
];
const tokenPattern = token => {
  const s = escapeRegex(token).replace(/ /g, "[\\s_\\-]*");
  return /^[A-Z]{2,3}$/.test(token) ? `(?:^|[^A-Za-z])${s}(?:[^A-Za-z]|$)` : s;
};
const REGIONS = REGION_DATA.map(([name, icon, tokens]) => {
  const pattern = tokens.map(tokenPattern).join("|");
  return { name, icon, pattern, regex: new RegExp(pattern, "i") };
});
// Mihomo Provider 使用 regexp2，支持前瞻；让动态节点和静态节点执行同样的唯一地区匹配。
const exclusiveRegionPattern = r => {
  const others = REGIONS.filter(x => x.name !== r.name).map(x => `(?:${x.pattern})`).join("|");
  return `^(?=[\\s\\S]*(?:${r.pattern}))(?![\\s\\S]*(?:${others}))[\\s\\S]*$`;
};
const AI_EXCLUDE_PATTERN = REGIONS.filter(r => SETTINGS.AI_EXCLUDED_REGIONS.includes(r.name)).map(exclusiveRegionPattern).join("|");
const OTHER_PATTERN = `^(?!(?:${REGIONS.map(exclusiveRegionPattern).join("|")}))[\\s\\S]*$`;
const classify = name => {
  const matches = REGIONS.filter(r => r.regex.test(name));
  // 多地区名称不猜测出口；原始名字分类，不受重命名后缀影响。
  return matches.length === 1 ? matches[0].name : "Other";
};
const providerRegex = s => `(?i)(?:${s})`;

// ==================== 3. 节点与 Provider ====================
function prepareNodes(cfg) {
  const used = new Set(RESERVED), nameMap = new Map(), duplicateNames = new Set();
  const records = [];
  for (const p of list(cfg.proxies)) {
    if (!p || typeof p !== "object" || typeof p.name !== "string" || !p.name.trim() || !isProxy(p)) continue;
    const original = p.name;
    // 防止订阅节点伪装成生成的链式代理链路，或与生成的出站名称冲突。
    const base = isChainName(original.trim()) ? `原节点 ${original.trim()}` : original.trim();
    let name = base, idx = 1;
    while (used.has(name.toLowerCase())) name = `${base}_${idx++}`;
    used.add(name.toLowerCase());
    if (nameMap.has(original)) duplicateNames.add(original);
    else nameMap.set(original, name);
    const node = { ...p, name };
    // 仅控制连接代理服务器所用地址族，不关闭节点底层 QUIC/Hysteria/TUIC。
    node["ip-version"] = "ipv4";
    records.push({ node, original, region: classify(original), info: SETTINGS.FILTER_REGEX.test(original) });
  }
  const resolveDialer = (value, label) => {
    if (value == null || value === "") return value;
    if (value === "DIRECT") return value; // 显式连接代理服务器的底层出口，不是应用兜底。
    if (duplicateNames.has(value)) throw new Error(`${label} 的 dialer-proxy 引用重名节点：${value}`);
    if (nameMap.has(value)) return nameMap.get(value);
    // 旧策略组可能与新组形成环或改变链式代理语义；不静默改写成直连。
    throw new Error(`${label} 的 dialer-proxy=${value} 无法安全迁移；请改为唯一的静态代理节点名称或显式 DIRECT`);
  };
  for (const r of records) {
    if (r.node["dialer-proxy"]) r.node["dialer-proxy"] = resolveDialer(r.node["dialer-proxy"], r.node.name);
  }
  const byName = new Map(records.map(r => [r.node.name, r.node]));
  for (const r of records) {
    const seen = new Set([r.node.name]);
    let d = r.node["dialer-proxy"];
    while (byName.has(d)) {
      if (seen.has(d)) throw new Error(`链式代理循环引用：${r.node.name}`);
      seen.add(d); d = byName.get(d)["dialer-proxy"];
    }
  }
  cfg.proxies = records.map(r => r.node);
  return { records, resolveDialer };
}

// 只解析 http(s) URL 的主机名；不依赖客户端 JS 环境可能缺少的 URL 全局对象。
function urlHost(url) {
  const m = /^https?:\/\/(?:[^/?#@]*@)?(\[[^\]]+\]|[^:/?#]+)(?::\d+)?(?:[/?#]|$)/i.exec(String(url || ""));
  if (!m || m[1].startsWith("[") || /^\d+(?:\.\d+){3}$/.test(m[1])) return "";
  try { return normalizeDomain(m[1]); } catch (_) { return ""; }
}
function prepareProviders(cfg, resolveDialer) {
  const providers = Object.create(null), bootstrapHosts = [];
  const used = new Set(RESERVED);
  const reservedPattern = `^(?:(?:${[...BUILTIN, ...RESERVED_GROUPS].map(escapeRegex).join("|")})$|${escapeRegex(CHAIN_PREFIX.trim())})`;
  for (const [original, raw] of Object.entries(object(cfg["proxy-providers"]))) {
    if (!raw || typeof raw !== "object" || !original.trim()) throw new Error(`无效 Proxy Provider：${original}`);
    const base = original.trim();
    let name = base, idx = 1;
    while (used.has(name.toLowerCase()) || name.toLowerCase() === "default") name = `${base}_${idx++}`;
    used.add(name.toLowerCase());
    const p = { ...raw };
    p["exclude-type"] = uniq([...String(raw["exclude-type"] || "").split("|"), ...UNSAFE_TYPES]).join("|");
    // 内核的 Provider 过滤器用反引号拆分多个正则；保留已有表达式。
    p["exclude-filter"] = [raw["exclude-filter"], providerRegex(reservedPattern)].filter(Boolean).join("`");
    if (p["dialer-proxy"]) p["dialer-proxy"] = resolveDialer(p["dialer-proxy"], name);
    p.override = { ...object(p.override), "ip-version": "ipv4" };
    if (p.override["dialer-proxy"]) p.override["dialer-proxy"] = resolveDialer(p.override["dialer-proxy"], name);
    p["health-check"] = { ...object(p["health-check"]), enable: true, url: SETTINGS.TEST_URL,
      interval: 300, timeout: 5000, lazy: true, "expected-status": 204 };
    // Provider 首次下载不能依赖自己尚未加载的节点。只允许控制面直连引导。
    if (String(p.type).toLowerCase() === "http") {
      p.proxy = "DIRECT";
      const h = urlHost(p.url); if (h) bootstrapHosts.push(h);
    }
    providers[name] = p;
  }
  cfg["proxy-providers"] = providers;
  // 保留 rule-providers 及其依赖，但显式指定下载出口，避免引用已删除旧策略组。
  const rules = Object.create(null);
  for (const [name, raw] of Object.entries(object(cfg["rule-providers"]))) {
    const p = { ...object(raw) };
    if (String(p.type).toLowerCase() === "http") {
      p.proxy = "DIRECT";
      const h = urlHost(p.url); if (h) bootstrapHosts.push(h);
    }
    rules[name] = p;
  }
  cfg["rule-providers"] = rules;
  return { providerNames: Object.keys(providers), bootstrapHosts: uniq(bootstrapHosts) };
}

// ==================== 4. 策略组 ====================
function buildProxyGroups(records, providerNames, chain = null) {
  const groups = [], dynamic = providerNames.length > 0;
  const normal = records.filter(r => !r.info), info = records.filter(r => r.info);
  const names = rs => rs.map(r => r.node.name);
  const infoPattern = SETTINGS.FILTER_REGEX.source;
  const add = (name, type, proxies, icon = "Available.png", extra = {}) => {
    groups.push({ name, type, proxies: uniq(proxies), icon: SETTINGS.ICON_BASE + icon,
      "empty-fallback": "REJECT", ...extra });
  };
  const providerFields = (filter, exclude) => dynamic ? {
    use: providerNames.slice(), ...(filter ? { filter: providerRegex(filter) } : {}),
    ...(exclude ? { "exclude-filter": providerRegex(exclude) } : {}),
    "exclude-type": UNSAFE_TYPE_FILTER
  } : {};
  const triplet = (name, rs, icon, filter = "", exclude = infoPattern) => {
    const members = names(rs);
    if (!members.length && !dynamic) { add(name, "select", ["REJECT"], icon); return; }
    const fields = providerFields(filter, exclude);
    // 动态组可能当前为空，必须使用 empty-fallback=REJECT；旧内核会忽略此字段。
    // 不向测速组添加 DIRECT/COMPATIBLE，也不引入不可靠的空 Provider 直连兜底。
    const base = { ...fields, url: SETTINGS.TEST_URL };
    add(`URL Test - ${name}`, "url-test", members, icon, { ...base, ...SETTINGS.URL_TEST_EXTRA });
    add(`BetterFB - ${name}`, "url-test", members, icon, { ...base, ...SETTINGS.BETTER_FB_EXTRA });
    add(name, "select", [`BetterFB - ${name}`, `URL Test - ${name}`, ...members], icon, fields);
  };
  const active = REGIONS.filter(r => dynamic || normal.some(n => n.region === r.name));
  const others = normal.filter(n => n.region === "Other");
  const hasOther = dynamic || others.length > 0;
  const activeNames = active.map(r => r.name);
  const allTarget = (chain && chain.allEnabled) ? ALL_CHAIN_EXIT : "All";
  const aiTarget = (chain && chain.aiEnabled) ? AI_CHAIN_EXIT : "ai";
  add("main", "select", [allTarget, ...activeNames, ...(hasOther ? ["Other"] : [])]);
  // 严格手动组的第一项必须是真正的 REJECT，不能被 Provider 的过滤条件剔除。
  // 组级豁免不影响 Provider 自身的保留名称及 UNSAFE_TYPES 过滤。
  const manualGroup = (name, rs, icon, exclude) => {
    const fields = providerFields("", exclude);
    if (dynamic) {
      fields["exclude-type"] = UNSAFE_TYPES.filter(t => t !== "reject").join("|");
      if (exclude) fields["exclude-filter"] = providerRegex(`^(?!REJECT$)(?=[\\s\\S]*(?:${exclude}))[\\s\\S]*$`);
    }
    add(name, "select", ["REJECT", ...names(rs)], icon, {
      ...fields, "default-selected": "REJECT"
    });
  };
  if (SETTINGS.ALL_STRICT_MANUAL_MODE === true) {
    manualGroup("All", normal, "Available.png", infoPattern);
  } else {
    triplet("All", normal, "Available.png");
  }
  const ai = normal.filter(n => !SETTINGS.AI_EXCLUDED_REGIONS.includes(n.region));
  // 静态节点和动态 Provider 使用同一原则：排除明确 HK 与提示节点。
  // 不再要求命中地区白名单，避免美西、混合中转及未知命名的节点被全部过滤。
  const aiExclude = [infoPattern, AI_EXCLUDE_PATTERN].filter(Boolean).map(p => `(?:${p})`).join("|");
  if (SETTINGS.AI_STRICT_MANUAL_MODE === true) {
    manualGroup("ai", ai, "ChatGPT.png", aiExclude);
  } else {
    triplet("ai", ai, "ChatGPT.png", "", aiExclude);
  }
  add("tg", "select", activeNames.includes("SG") ? (normal.some(n => n.region === "SG") ? ["SG", "main"] : ["main", "SG"]) : ["main"], "Telegram.png");
  for (const r of active) triplet(r.name, normal.filter(n => n.region === r.name), r.icon, exclusiveRegionPattern(r));
  if (hasOther) triplet("Other", others, "Available.png", OTHER_PATTERN);
  if (info.length || dynamic) add("info", "select", names(info), "Available.png", {
    ...providerFields(infoPattern, ""), hidden: true
  });
  // 保留 GLOBAL 自定义组，但不把提示节点或内置 DIRECT 暴露为全局出口。
  add("GLOBAL", "select", ["main", allTarget, aiTarget, "tg", ...activeNames, ...(hasOther ? ["Other"] : [])], "Global.png");
  return groups;
}

// ==================== 5. 分流规则 ====================
function pickDirectRules(rules, providers) {
  const allowed = new Set(["DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD", "DOMAIN-WILDCARD", "DOMAIN-REGEX", "GEOSITE", "GEOIP", "IP-CIDR", "IP-CIDR6", "IP-ASN", "RULE-SET"]);
  const result = [];
  for (const raw of list(rules)) {
    if (typeof raw !== "string") continue;
    const parts = raw.trim().split(",").map(s => s.trim());
    const kind = parts[0].toUpperCase();
    if (!allowed.has(kind) || !parts[1] || parts[2] !== "DIRECT" || parts.length > 4 ||
      (parts.length === 4 && parts[3] !== "no-resolve")) continue;
    if (kind === "RULE-SET" && !has(providers, parts[1])) continue;
    if (kind === "IP-CIDR6") continue; // 本版不启用 IPv6。
    // 防止旧规则迫使 IP 规则为未解析的目标发起额外查询。
    if (["GEOIP", "IP-CIDR", "IP-ASN"].includes(kind) && parts.length === 3) parts.push("no-resolve");
    result.push(parts.join(","));
  }
  return uniq(result);
}
function buildRules(cfg, bypass, force, oldRules, chain = null) {
  // Mihomo 在 UDP 出站不支持 UDP 时可能继续向下匹配规则。
  // 链式代理/严格组可能被 main / GLOBAL 等间接引用，故全局拒绝应用 UDP（DNS 劫持先处理）。
  const blockUdp = SETTINGS.BLOCK_ALL_APP_UDP || Boolean(chain) || strictEnabled();
  const privacy = [
    "IP-CIDR6,::/0,REJECT,no-resolve",
    "DST-PORT,53,REJECT", "DST-PORT,853,REJECT",
    // STUN/TURN 可以使用任意端口，以下只是额外拦截常见端口和名称。
    "DST-PORT,3478-3481,REJECT", "DST-PORT,5349-5350,REJECT", "DST-PORT,19302-19309,REJECT",
    "DOMAIN-KEYWORD,stun.,REJECT", "DOMAIN-KEYWORD,turn.,REJECT",
    ...(blockUdp ? ["NETWORK,UDP,REJECT"] : [])
  ];
  const manual = [ ...force.map(d => `DOMAIN-SUFFIX,${d},main`), ...bypass.map(d => `DOMAIN-SUFFIX,${d},DIRECT`) ];
  const local = ["GEOSITE,private,DIRECT", "GEOIP,private,DIRECT,no-resolve"];
  // 链式模式下 AI 分类优先于手动 DIRECT / main，防止 AI 流量意外绕过链式出口。
  // 隐私拦截仍优先；仅命中 AI 的域名优先于普通手动分流及广告规则。
  const protectAI = SETTINGS.AI_STRICT_MANUAL_MODE === true || Boolean(chain && chain.aiEnabled);
  const aiChainRules = [
    ...(chain ? chain.extraDomains.map(d => `DOMAIN-SUFFIX,${d},${chain.extraExit}`) : []),
    ...(protectAI ? [`GEOSITE,category-ai-!cn,${chain && chain.aiEnabled ? AI_CHAIN_EXIT : "ai"}`] : [])
  ];
  const overseas = [...(protectAI ? [] : ["GEOSITE,category-ai-!cn,ai"]), "GEOSITE,telegram,tg", "GEOIP,telegram,tg,no-resolve", "GEOSITE,gfw,main"];
  const direct = SETTINGS.PROXY_ALL_PUBLIC_TRAFFIC ? [] : [
    "GEOSITE,google-cn,DIRECT", "GEOSITE,synology,DIRECT", "DOMAIN-SUFFIX,sharepoint.com,DIRECT",
    ...(SETTINGS.PRESERVE_SUBSCRIPTION_DIRECT_RULES ? pickDirectRules(oldRules, cfg["rule-providers"]) : []),
    "GEOSITE,cn,DIRECT", "GEOIP,CN,DIRECT,no-resolve"
  ];
  // 手动规则优先于广告/地理分流；防泄漏拦截规则优先于手动规则。
  // AI 严格模式或 AI 链式代理开启时，AI 规则优先于普通手动分流。
  return uniq([...privacy, ...aiChainRules, ...manual, "GEOSITE,category-ads-all,REJECT", ...local, ...overseas, ...direct, "MATCH,main"]);
}

// ==================== 6. DNS / TUN / Sniffer ====================
function applyDns(cfg, bootstrapHosts, chain = null) {
  const bootstrap = SETTINGS.BOOTSTRAP_DOH.slice();
  const publicDNS = SETTINGS.PUBLIC_DOH.slice();
  const directBootstrap = bootstrap.map(u => `${u}#DIRECT`);
  const localFilter = ["geosite:private", "localhost", "+.localhost", "+.local", "+.lan", "+.home.arpa", "+.arpa", "*"];
  const privateDNS = SETTINGS.LAN_DNS ? [SETTINGS.LAN_DNS] : ["rcode://name_error"];
  const policy = {};
  for (const d of localFilter) policy[d] = privateDNS;
  // 已知控制面主机名是引导例外，使用精确匹配，不放开整个主域名。
  for (const h of bootstrapHosts) policy[h] = directBootstrap;
  // 一跳严格模式也绑定 AI DNS，避免 AI 连接被拒绝时仍通过 main 解析 AI 域名。
  if (SETTINGS.AI_STRICT_MANUAL_MODE === true) {
    policy["geosite:category-ai-!cn"] = dohFor("ai");
  }
  if (chain) {
    // AI 公网域名的真实 DNS 解析也走同一链式代理链路；无明文 / main / DIRECT 备用。
    // 代理端点域名仍使用原有加密引导解析，避免链式 DNS 循环；推荐用 IPv4 端点。
    const aiDNS = dohFor(AI_CHAIN_EXIT);
    if (chain.aiEnabled) policy["geosite:category-ai-!cn"] = aiDNS;
    const extraDNS = chain.aiEnabled ? aiDNS :
      dohFor(ALL_CHAIN_EXIT);
    for (const d of chain.extraDomains) policy[`+.${d}`] = extraDNS;
  }
  cfg.dns = {
    enable: true, listen: "127.0.0.1:1053", ipv6: false,
    "cache-algorithm": "arc", "prefer-h3": false, "use-hosts": true, "use-system-hosts": false,
    "respect-rules": false, // DNS 出口显式使用 #main/#DIRECT；避免规则递归。
    "enhanced-mode": "fake-ip", "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter-mode": "blacklist", "fake-ip-filter": uniq([...localFilter, ...bootstrapHosts]),
    "default-nameserver": bootstrap,
    "proxy-server-nameserver": directBootstrap,
    nameserver: publicDNS,
    "direct-nameserver": directBootstrap,
    "direct-nameserver-follow-policy": true,
    "nameserver-policy": policy
  };
  // 不继承订阅 DNS/fallback/hosts，防止旧的 system、明文或不可信 DNS 复活。
  cfg.hosts = { ...object(SETTINGS.LOCAL_HOSTS) };
  if (SETTINGS.GOOGLE_PLAY_HOST_ALIAS) cfg.hosts["services.googleapis.cn"] = ["services.googleapis.com"];
  if (SETTINGS.BLOCK_BILIBILI_PCDN) {
    cfg.hosts["+.mcdn.bilivideo.com"] = ["0.0.0.0"];
    cfg.hosts["+.mcdn.bilivideo.cn"] = ["0.0.0.0"];
  }
}
function applyTun(cfg) {
  // 不继承 route-exclude / exclude-package / exclude-interface 等绕过规则。
  const old = object(cfg.tun);
  cfg.tun = {
    ...(typeof old.device === "string" && old.device ? { device: old.device } : {}),
    ...(Number.isInteger(old.mtu) && old.mtu > 0 ? { mtu: old.mtu } : {}),
    enable: true, stack: "system", "auto-route": true, "auto-detect-interface": true,
    "strict-route": true, "dns-hijack": ["any:53", "tcp://any:53"]
  };
  cfg.ipv6 = false;
  cfg["allow-lan"] = false;
  cfg["bind-address"] = "127.0.0.1";
  // 额外入站及独立隧道可绕过主规则，隐私优先不保留。
  delete cfg.listeners;
  delete cfg.tunnels;
  delete cfg["sub-rules"];
}
function applySniffer(cfg) {
  cfg.sniffer = {
    enable: true, "force-dns-mapping": true, "parse-pure-ip": true,
    "override-destination": true,
    sniff: {
      HTTP: { ports: [80, "8080-8442", "8444-8880"], "override-destination": true },
      TLS: { ports: [443, 8443] },
      QUIC: { ports: [443, 8443] }
    }
  };
}
function applyRuntime(cfg) {
  cfg.mode = "rule";
  cfg["log-level"] = "warning";
  cfg["geodata-mode"] = true;
  cfg["geo-auto-update"] = true;
  cfg["geo-update-interval"] = 24;
  cfg["geox-url"] = { ...object(cfg["geox-url"]), geoip: SETTINGS.GEOIP_URL, geosite: SETTINGS.GEOSITE_URL };
  cfg.profile = { ...object(cfg.profile), "store-selected": true, "store-fake-ip": false };
}

// ==================== 7. 生成配置自检 ====================
// 检查所有静态引用及链式代理的可达路径。失败时不返回半成品；请确认客户端已成功重载。
function auditConfig(cfg, chain) {
  const fail = message => { throw new Error(`配置自检失败：${message}`); };
  const proxyMap = new Map(), groupMap = new Map(), seen = new Set();
  const register = (m, v) => {
    const key = v.name.toLowerCase();
    if (seen.has(key)) fail(`重复名称 ${v.name}`);
    seen.add(key); m.set(v.name, v);
  };
  for (const p of cfg.proxies) register(proxyMap, p);
  for (const g of cfg["proxy-groups"]) register(groupMap, g);
  const exists = n => proxyMap.has(n) || groupMap.has(n) || BUILTIN.includes(n);
  const edges = n => groupMap.has(n) ? groupMap.get(n).proxies :
    proxyMap.has(n) && proxyMap.get(n)["dialer-proxy"] ? [proxyMap.get(n)["dialer-proxy"]] : [];
  const state = new Map();
  const visit = n => {
    if (!exists(n)) fail(`引用不存在 ${n}`);
    if (state.get(n) === 1) fail(`循环引用 ${n}`);
    if (state.get(n) === 2) return;
    state.set(n, 1); for (const d of edges(n)) visit(d); state.set(n, 2);
  };
  for (const n of [...proxyMap.keys(), ...groupMap.keys()]) visit(n);
  for (const g of groupMap.values()) {
    if (!g.proxies.length && !list(g.use).length) fail(`空组 ${g.name}`);
    if (g["empty-fallback"] !== "REJECT") fail(`非拒绝空组兜底 ${g.name}`);
    for (const p of g.proxies) if (["DIRECT", "COMPATIBLE", "PASS", "PASS-RULE"].includes(p)) fail(`不安全组成员 ${g.name}`);
    for (const p of list(g.use)) if (!has(cfg["proxy-providers"], p)) fail(`Provider 不存在 ${p}`);
  }
  for (const rule of cfg.rules) {
    const fields = rule.split(",");
    const target = fields[fields.length - 1] === "no-resolve" ? fields[fields.length - 2] : fields[fields.length - 1];
    if (!exists(target)) fail(`规则目标不存在 ${target}`);
  }
  for (const g of ["main", "ai", "All", "tg", "GLOBAL"]) if (!groupMap.has(g)) fail(`缺少组 ${g}`);
  const dns = cfg.dns;
  for (const u of [...list(dns.nameserver), ...list(dns["direct-nameserver"]), ...list(dns["proxy-server-nameserver"]),
    ...Object.values(dns["nameserver-policy"]).flatMap(v => list(v))]) {
    if (typeof u !== "string") fail("DNS 格式无效");
    if (u.includes("#")) {
      const tag = u.split("#")[1];
      if (!exists(tag)) fail(`DNS 出口不存在 ${tag}`);
    }
  }
  if ((chain || strictEnabled()) && !cfg.rules.includes("NETWORK,UDP,REJECT")) fail("链式代理/严格模式必须拒绝应用 UDP");
  // 严格模式无论是否开启链式代理，均不得出现自动选择或直连备用。
  for (const [name, strict] of [["ai", SETTINGS.AI_STRICT_MANUAL_MODE], ["All", SETTINGS.ALL_STRICT_MANUAL_MODE]]) {
    if (!strict) continue;
    const g = groupMap.get(name);
    if (g.type !== "select" || g.proxies[0] !== "REJECT" || g["default-selected"] !== "REJECT" ||
      g.proxies.some(n => n !== "REJECT" && !proxyMap.has(n)) ||
      groupMap.has(`BetterFB - ${name}`) || groupMap.has(`URL Test - ${name}`)) fail(`严格手动组无效 ${name}`);
  }
  const exits = [AI_CHAIN_EXIT, ALL_CHAIN_EXIT];
  // 测速仅用原始节点或 Provider，不测生成的链式出口。
  for (const g of groupMap.values()) {
    if (g.type === "url-test" && g.proxies.some(n => !proxyMap.has(n) || exits.includes(n))) fail(`测速池不是原始节点 ${g.name}`);
    if (!["main", "GLOBAL"].includes(g.name) && g.proxies.some(n => exits.includes(n))) fail(`链式出口误入前置组 ${g.name}`);
  }
  for (const [enabled, alias, name] of [[Boolean(chain && chain.aiEnabled), AI_CHAIN_EXIT, "ai"], [Boolean(chain && chain.allEnabled), ALL_CHAIN_EXIT, "All"]]) {
    const p = proxyMap.get(alias);
    if (!enabled) { if (p || groupMap.has(alias)) fail(`已关闭链式出口仍存在 ${alias}`); continue; }
    if (!p || p["dialer-proxy"] !== name || p.udp !== false || groupMap.has(alias)) fail(`链式出口无效 ${alias}`);
    const main = groupMap.get("main"), global = groupMap.get("GLOBAL");
    if (!global.proxies.includes(alias) || global.proxies.includes(name)) fail(`GLOBAL 链式入口无效 ${alias}`);
    if (name === "All" && (main.proxies[0] !== alias || main.proxies.includes(name))) fail("main 的 All 链式入口无效");
    if (name === "ai" && (!cfg.rules.includes(`GEOSITE,category-ai-!cn,${alias}`) ||
      !list(dns["nameserver-policy"]["geosite:category-ai-!cn"]).length ||
      !list(dns["nameserver-policy"]["geosite:category-ai-!cn"]).every(u => u.endsWith(`#${alias}`)))) fail("AI 链式分流或 DNS 出口无效");
  }
}

// ==================== 8. 主流程 ====================
function main(config) {
  validateSettings();
  const cfg = { ...object(config) };
  // 防止对旧版或本版生成后的链式配置再次覆写；必须使用原始订阅。
  const priorGroups = list(cfg["proxy-groups"]);
  const generated = ["main", "ai", "All", "tg", "GLOBAL"].every(name => priorGroups.some(g => g && g.name === name && g["empty-fallback"] === "REJECT"));
  if (generated && list(cfg.rules).includes("MATCH,main") && list(cfg.proxies).some(p => p && p["dialer-proxy"])) {
    throw new Error("检测到已生成的链式配置；请对原始订阅应用覆写脚本，不要对生成后的 YAML 重复覆写");
  }
  const chain = prepareChain();
  const oldRules = list(cfg.rules);
  const { bypass, force } = checkDomainLists();
  const { records, resolveDialer } = prepareNodes(cfg);
  const { providerNames, bootstrapHosts: providerHosts } = prepareProviders(cfg, resolveDialer);
  // dialer-proxy 中的服务器域名可能由本地解析器解析，而不是 proxy-server-nameserver。
  // 为这些已知控制面域名设置精确引导 DNS，防止冷启动时通过自身链路解析自身。
  const bootstrapHosts = uniq([...providerHosts,
    ...records.filter(r => r.node["dialer-proxy"]).map(r => endpointHost(r.node.server)),
    ...(chain ? [endpointHost(chain.server)] : [])]);
  if (chain) {
    // 防止显式链式域名与直连 DNS 引导例外重叠；这种配置不能同时满足两种语义。
    for (const d of chain.extraDomains) {
      if (bootstrapHosts.some(h => h === d || h.endsWith(`.${d}`))) {
        throw new Error(`EXTRA_DOMAINS 与控制面 DNS 引导域名冲突：${d}`);
      }
    }
  }
  cfg["proxy-groups"] = buildProxyGroups(records, providerNames, chain);
  // 后置加入，不能被 All、ai、地区组或其自动测速选中，避免循环引用。
  if (chain) cfg.proxies.push(...chain.nodes);
  cfg.rules = buildRules(cfg, bypass, force, oldRules, chain);
  applyDns(cfg, bootstrapHosts, chain);
  applyTun(cfg);
  applySniffer(cfg);
  applyRuntime(cfg);
  auditConfig(cfg, chain);
  return cfg;
}
