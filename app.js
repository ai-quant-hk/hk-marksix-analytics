(function () {
  var D = window.SITE_DATA || {};
  function wk(s) {
    s = String(s == null ? "" : s);
    var m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return s;
    var names = ["日", "一", "二", "三", "四", "五", "六"];
    var wd = null;
    if (/T\d{2}:\d{2}/.test(s)) {
      var t = new Date(s);
      if (!isNaN(t)) wd = names[new Date(t.getTime() + 8 * 3600 * 1000).getUTCDay()];
    }
    if (wd == null) wd = names[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
    return s.replace(m[0], m[0] + "（星期" + wd + "）");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var RED_BALLS = [1,2,7,8,12,13,18,19,23,24,29,30,34,35,40,45,46];
  var BLUE_BALLS = [3,4,9,10,14,15,20,25,26,31,36,37,41,42,47,48];
  function ballColor(n) {
    if (RED_BALLS.indexOf(n) >= 0) return "red";
    if (BLUE_BALLS.indexOf(n) >= 0) return "blue";
    return "green";
  }
  function balls(nums, extra) {
    var h = '<div class="balls">' + (nums || []).map(function (n) {
      return '<span class="ball ' + ballColor(n) + '">' + n + "</span>";
    }).join("");
    if (extra != null) h += '<span class="ball extra ' + ballColor(extra) + '">' + extra + "</span>";
    return h + "</div>";
  }

  document.getElementById("site-title").textContent = D.site_title || "香港六合彩量化分析系統";
  document.getElementById("site-subtitle").textContent = D.site_subtitle || "HK Mark Six Analytics";
  document.getElementById("framework-badge").textContent = "框架 " + (D.framework_version || "");
  document.getElementById("updated-at").textContent = "數據更新：" + wk(D.updated_at || "");

  var tabs = document.querySelectorAll(".tab");
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.classList.remove("active"); });
      t.classList.add("active");
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("active"); });
      document.getElementById("tab-" + t.dataset.tab).classList.add("active");
    });
  });

  document.getElementById("honesty-card").innerHTML = "<h2>先講清楚</h2><p>" + esc(D.honesty) + "</p>";

  var p = D.pending || {};
  var p7 = D.pending7 || {};
  var sets = p.sets || {};
  var setNames = Object.keys(sets);
  var setsDetail = D.sets_detail || {};
  function fmt4(v) {
    if (v == null || v === "") return "";
    var n = Number(v);
    return isFinite(n) ? n.toFixed(4) : "";
  }
  function setDetailHtml(k, d, nums) {
    if (!d || d.rank == null || d.candidate_count == null || d.score == null) return "";
    var standalone = (d.standalone_best || []).join(" ");
    var sameSet = standalone === (nums || []).join(" ");
    var lines = (d.checks || []).map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("");
    lines += "<li>框架分 " + esc(fmt4(d.score)) + " · 排名第 " + esc(d.rank) + "（候選 " + esc(Number(d.candidate_count).toLocaleString("en-US")) + " 個）</li>";
    if (d.standalone_best != null && d.standalone_score != null && d.cross_cost != null) {
      lines += sameSet
        ? "<li>單獨最高就係呢組（跨組分差 " + esc(fmt4(d.cross_cost)) + "）</li>"
        : "<li>單獨最高：" + esc(standalone) + "（" + esc(fmt4(d.standalone_score)) + "）跨組分差 " + esc(fmt4(d.cross_cost)) + "</li>";
    }
    return '<details class="set-detail"><summary>點解揀呢組（合規檢查同框架分）</summary><ul>' + lines + "</ul></details>";
  }
  var picksHtml = "<p class='muted'><span class='dot red'></span>紅波 <span class='dot blue'></span>藍波 <span class='dot green'></span>綠波（金圈為特別號碼）</p>";
  if (D.announcement) picksHtml += '<p class="muted">' + esc(D.announcement) + "</p>";
  ["新機框架", "歷年框架"].forEach(function (fw) {
    var f = (p.frameworks || {})[fw]; if (!f) return;
    picksHtml += '<div class="framework-block"><h3>' + esc(fw) + '</h3><p class="muted">基準：' + esc(f.baseline_label || "") + "（" + esc(f.baseline_rows || "") + " 期）；中位組用呢個基準嘅中位分佈。</p>";
    Object.keys(f.sets || {}).forEach(function (name) {
      var k = fw + "_" + name;
      picksHtml += '<p class="set-name">' + esc(name) + "</p>" + balls(f.sets[name]) + setDetailHtml(k, setsDetail[k], f.sets[name]);
    });
    if (f.seven) picksHtml += '<p class="set-name">' + esc(f.seven_name || "七字複式") + '（7 注）</p>' + (f.seven_subtitle ? '<p class="muted">' + esc(f.seven_subtitle) + '</p>' : '') + balls(f.seven);
    picksHtml += "</div>";
  });
  if ((p.consensus_numbers || []).length || p.consensus_seven) picksHtml += '<p class="muted">共識號碼（四組入面出現兩次或以上）：' + esc((p.consensus_numbers || []).join("、") || "冇") + "；七字共識（兩組七字都有）：" + esc((p.consensus_seven || []).join("、") || "冇重疊（兩種揀法唔同）") + "</p>";

  document.getElementById("next-card").innerHTML =
    "<h2>下一期推介</h2><p><strong>第 " + esc(p.for_draw || "—") + " 期 · " + wk(esc(p.draw_date || "")) + "</strong>" +
    (p.framework_version ? " · 框架 " + esc(p.framework_version) + (p.framework_version === "v4" ? " 雙框架" : " 生成") : "") + "</p>" +
    picksHtml + '<p class="muted">開獎後覆盤會更新，兩版分開計。</p>';

  var c = D.cumulative || {}, c7 = D.cumulative7 || {};
  var cumHtml = "<h2>累計表現</h2>";
  var cv4 = D.cumulative_v4 || {}, c7v4 = D.cumulative7_v4 || {};
  function fwCum(cv, fw) { var d = cv[fw] || {}; return '已覆盤 ' + (d.draws_reviewed||0) + ' 期、命中 ' + (d.total_hits||0) + ' / 期望 ' + (d.expected_total_hits||0); }
  function fwCum7(cv, fw) { var d = cv[fw] || {}; return '已覆盤 ' + (d.draws_reviewed||0) + ' 期、包含正選 ' + (d.total_mains_contained||0) + ' / 期望 ' + (d.expected_total||0) + '、有獎 ' + (d.prize_draws||0) + ' 期'; }
  cumHtml += '<p>v4 雙框架累計（27/001 起，兩版分開；每框架每期理論期望 1.469）：新機框架' + fwCum(cv4, "新機框架") + '；歷年框架' + fwCum(cv4, "歷年框架") + '。</p>' +
    '<p>v4 七字累計（每組每期理論期望 0.857，中獎機會 3.10%/期）：新機七字複式' + fwCum7(c7v4, "新機框架") + '；歷年七字複式' + fwCum7(c7v4, "歷年框架") + '。</p><h3>舊版封存紀錄</h3>';
  if (!c.draws_reviewed) {
    cumHtml += '<p class="empty">v2 試行未開始：已覆盤期數 0。第一期覆盤喺 26/132 開獎後。</p>';
  } else {
    cumHtml += '<div class="big-stats">' +
      '<div class="stat"><div class="v">' + c.draws_reviewed + '</div><div class="k">已覆盤期數</div></div>' +
      '<div class="stat"><div class="v">' + c.total_hits + '</div><div class="k">四組總命中</div></div>' +
      '<div class="stat"><div class="v">' + (c.prizes_won || 0) + '</div><div class="k">中獎次數</div></div>' +
      '<div class="stat"><div class="v">' + (c7.total_mains_contained || 0) + '</div><div class="k">七字包含正選總數</div></div></div>' +
       '<p class="muted">封存累計對理論期望：四組命中 ' + c.total_hits + ' / 期望 ' + (c.expected_total_hits || 0) + '；七字包含正選 ' + (c7.total_mains_contained || 0) + ' / 期望 ' + (c7.expected_total || 0) + '（每組每期期望 ' + (c.expected_hits_per_set || 0.735) + '，七字每期 ' + (c7.expected_per_draw || 0.857) + '）。</p>' +
      (c.by_version ? '<p class="muted">按版本分開：' + Object.keys(c.by_version).map(function (v) {
        var b = c.by_version[v] || {};
        return esc(v) + " 已覆盤 " + (b.draws_reviewed || 0) + " 期、命中 " + (b.total_hits || 0) + " / 期望 " + (b.expected_total_hits || 0);
      }).join("；") + '。</p>' : "");
  }
  document.getElementById("cumulative-card").innerHTML = cumHtml;

  document.getElementById("latest-card").innerHTML = "<h2>最近開獎</h2>" +
    (D.latest_draws || []).map(function (d) {
      return "<p><strong>" + esc(d.issue) + "</strong> · " + wk(esc(d.date)) + "</p>" + balls(d.mains, d.extra);
    }).join("");

  document.getElementById("picks-content").innerHTML =
    '<div class="card"><h2>第 ' + esc(p.for_draw || "—") + " 期推介（" + wk(esc(p.draw_date || "")) + "）</h2>" +
    picksHtml +
    '<p class="muted">' + (p.seed_key
      ? '產生方式可重現：四組種子 <code>' + esc(p.seed_key) + '</code>（v2），七字種子 <code>' + esc(p7.seed_key || "") + '</code>，基準為第五代攪珠機時代數據。'
      : '產生方式：v4 雙框架四組全域枚舉計分、確定性評分（冇隨機抽籤）；新機框架用第五代攪珠機數據，歷年框架用 49 號時代數據，兩邊中位基準唔同；新機七字複式用多角度加權（種子按期數固定、可重現，唔係每開一次隨機抽），歷年七字複式用覆蓋優化（結構覆蓋為主，歷年低頻同遺漏微調）。共識號碼即四組入面出現兩次或以上嘅號碼。') + '</p></div>';

  var st = D.gen5_stats || {};
  function pairList(list) {
    return (list || []).map(function (x) { return x[0] + "（" + x[1] + "）"; }).join("、");
  }
  var freqRows = (st.freq || []).map(function (f) {
    return "<tr><td><span class='dot " + ballColor(f.n) + "'></span>" + f.n + "</td><td class='num'>" + f.count + "</td><td class='num'>" + f.omission + "</td><td class='num'>" + f.last50 + "</td></tr>";
  }).join("");
  document.getElementById("stats-content").innerHTML =
    '<div class="card"><h2>點睇呢啲數字</h2>' +
    "<p><strong>遺漏期數</strong>：嗰個號碼已經幾多期冇出過。遺漏長唔代表「到期」會出，每期都係獨立隨機。</p>" +
    "<p><strong>近 50 期</strong>：最近 50 期出過幾多次，用嚟睇近期熱唔熱。</p>" +
    "<p><strong>卡方檢定（χ²）</strong>：檢查號碼分佈係咪同「完全隨機」差唔多。結論寫「與隨機一致」，即係見到嘅熱冷偏差唔出奇，唔可以攞嚟預測下一期。</p>" +
    "<p><strong>期望出現</strong>：如果完全隨機，每個號碼平均應該出幾多次，用嚟同實際次數對照。</p></div>" +
    '<div class="card"><h2>第五代攪珠機時代統計（' + esc(D.gen5_from) + " 起）</h2>" +
    "<p>基準期數 <strong>" + st.draws + "</strong> 期；每個號碼期望出現 " + st.expected_per_number +
    " 次；隨機性檢查（卡方 χ² = " + st.chi_square_df48 + "）結論：與隨機一致——熱冷偏差屬小樣本噪音。</p>" +
    "<p>最熱：" + pairList(st.hottest) + "<br>最冷：" + pairList(st.coldest) + "<br>最長遺漏：" + pairList(st.longest_omission) + "</p>" +
    "<table><tr><th>號碼</th><th class='num'>出現次數</th><th class='num'>遺漏期數</th><th class='num'>近 50 期</th></tr>" + freqRows + "</table>" +
    '<p class="muted">全歷史共 ' + D.total_draws + " 期（1976 年至今）；新機框架只用第五代攪珠機時代，歷年框架用 49 號時代（2002 年）起至最新一期，49 號之前嘅年代唔入任何推介基準。</p></div>";

  var hist = D.history || [];
  function historySetsHtml(h) {
    var historySets = h.sets || {};
    var names = Object.keys(historySets);
    if (!names.length) return "";
    return "<h3>推介組別</h3>" + names.map(function (k) {
      var item = historySets[k] || {};
      var nums = Array.isArray(item) ? item : (item.numbers || []);
      var outcome = "";
      if (!Array.isArray(item) && item.hits != null) {
        outcome = item.hits > 0
          ? " · 中 " + item.hits + " 個" + ((item.hit_numbers || []).length ? "（" + item.hit_numbers.join("、") + "）" : "")
          : " · 冇中正選";
        if (item.special_hit) outcome += " · 中特別號碼";
        outcome += item.prize_tier ? " · " + item.prize_tier : " · 無獎";
      }
      return '<p class="set-name">' + esc(k) + esc(outcome) + "</p>" + balls(nums) +
        setDetailHtml(k, (h.sets_detail || {})[k], nums);
    }).join("");
  }
  document.getElementById("review-content").innerHTML = hist.length
    ? hist.slice().reverse().map(function (h) {
        return '<div class="card"><h2>第 ' + esc(h.draw || h.for_draw || "") + " 期覆盤" + ((h.date || h.draw_date) ? "（" + wk(esc(h.date || h.draw_date)) + "）" : "") + "</h2>" +
          (h.winning ? "<p>開獎：</p>" + balls(h.winning.mains || h.winning, h.winning.extra) : "") +
          "<p>" + esc(h.summary || h.note || "") + "</p>" +
          historySetsHtml(h) +
          (h.structural ? '<p class="muted">' + esc(h.structural) + "</p>" : "") + "</div>";
      }).join("")
    : '<div class="card"><p class="empty">未有覆盤紀錄。26/132 開獎後第一期覆盤會喺度出現。</p></div>';

  var def = D.definitions || {};
  var bb = D.backtest_baseline || {};
  var bbRows = bb.strategies ? Object.keys(bb.strategies).map(function (k) {
    return "<tr><td>" + esc(k) + "</td><td class='num'>" + bb.strategies[k] + "</td></tr>";
  }).join("") : "";
  document.getElementById("framework-content").innerHTML =
    '<div class="card"><h2>框架說明（' + esc(D.framework_version || "") + "）</h2>" +
    "<h3>統計基準</h3><p>" + esc(def.baseline || "") + "</p>" +
    (D.framework_note ? "<h3>版本說明</h3><p>" + esc(D.framework_note) + "</p>" : "") +
    "<h3>雙框架兩組策略</h3><p>" + esc(def.sets || "") + "</p>" +
    "<h3>新機七字複式／歷年七字複式（兩種揀法唔同）</h3><p>" + esc(def.seven || "") + "</p>" +
    "<h3>覆盤管治</h3><p>" + esc(def.review || "") + "</p>" +
    "<h3>回測基準（舊版封存：v3 純評分對 v2，56 期，唔係 v4 雙框架回測）</h3><table><tr><th>策略</th><th class='num'>平均命中</th></tr>" + bbRows +
    "<tr><td>理論值</td><td class='num'>" + (bb.theory || 0.735) + "</td></tr></table>" +
    '<p class="muted">' + esc(bb.window || "") + "。呢個係舊版（v3／v2）回測，封存做紀錄；v4 雙框架由 27/001 起逐期覆盤驗證。回測顯示冇任何策略可靠地贏過隨機。</p>" +
    "<h3>版本紀錄</h3>" + (D.version_history || []).slice().reverse().map(function (v) {
      return "<p><strong>" + esc(v.version) + "</strong>（" + wk(esc(v.date)) + "）：" + esc(v.change) + "</p>";
    }).join("") + "</div>";

  // ---- Seven-number detail (angles + probabilities) ----
  var sd = D.seven_detail || {};
  if (sd.table && sd.table.length) {
    var w = sd.weights || {};
    var sevenRows = sd.table.map(function (r) {
      return "<tr><td><span class='dot " + ballColor(r.n) + "'></span>" + r.n + "</td><td class='num'>" + r.freq +
        "</td><td class='num'>" + r.last50 + "</td><td class='num'>" + r.omission +
        "</td><td class='num'>" + r.special + "</td><td class='num'>" + esc(fmt4(r.score)) + "</td></tr>";
    }).join("");
    var probRows = (sd.probs || []).map(function (x) {
      return "<tr><td>包含 " + x.k + " 個正選</td><td class='num'>" + x.p + "%</td></tr>";
    }).join("");
    document.getElementById("picks-content").innerHTML +=
      '<div class="card"><h2>新機七字複式角度數據（多角度加權）</h2>' +
      "<p>六個角度權重：基準期頻率 " + w.long_freq + "、近期熱度 " + w.recent_heat + "、遺漏 " + w.omission +
      "、配對共現 " + w.pair + "、特別號碼 " + w.special_freq + "、避熱門 " + w.anti_popular + "。</p>" +
      "<table><tr><th>號碼</th><th class='num'>基準期頻率</th><th class='num'>近 50 期</th><th class='num'>遺漏</th><th class='num'>特別號次數</th><th class='num'>綜合分</th></tr>" +
      sevenRows + "</table>" +
      "<h3>七字包含正選機率（理論值）</h3>" +
      "<p>期望包含 " + sd.expected + " 個正選；任何 7 個號碼包含全部 6 個正選嘅機率都係 7/13,983,816，角度只係組織覆蓋，唔提高機率。</p>" +
      "<table><tr><th>情況</th><th class='num'>機率</th></tr>" + probRows + "</table></div>";
    var c7 = D.cumulative7 || {};
    document.getElementById("picks-content").innerHTML +=
      '<div class="card"><h2>點解連續冇獎，七字都唔換號？</h2>' +
      "<p><strong>冇獎係常態</strong>：七字複式每期中獎機會約 <strong>" + sd.prize_prob_pct + "%</strong>（大約 " + sd.expected_wait + " 期先中一次），連續兩期冇獎嘅機率約 <strong>" + sd.no_prize_two_pct + "%</strong>。</p>" +
      "<p><strong>成績唔差</strong>：已覆盤 " + (c7.draws_reviewed || 0) + " 期合共包含 " + (c7.total_mains_contained || 0) + " 個正選號碼，理論期望係 " + (c7.expected_total || 0) + " 個。</p>" +
      "<p><strong>唔換號，係因為重新計分後佢仍然最高分</strong>：本期生成時用最新數據重新計分，現行組合總分 <strong>" + esc(fmt4(sd.set_score)) + "</strong>；最佳嘅單一換法（將 " + (sd.best_swap || {}).out + " 換做 " + (sd.best_swap || {}).in + "）得 <strong>" + esc(fmt4((sd.best_swap || {}).score)) + "</strong>，仍然低過現行組合。</p>" +
      "<p><strong>因為「連續冇中」而換號，唔會提高機會</strong>：任何 7 個號碼嘅中獎機會都係同一個 " + sd.prize_prob_pct + "%。框架跟評分走，唔跟連續冇中嘅感覺走。</p>" +
      "<p><strong>幾時先會變</strong>：數據累積到評分排名真係改變（例如某個號遺漏拉長、熱度消退），下一期生成會自動換號；或者覆盤證據過咗門檻，會提出改方向俾設計者決定。</p></div>";
  }


  // ---- 歷年七字複式 coverage detail ----
  var sh = D.seven_detail_hist || {};
  if (sh.table && sh.table.length) {
    var histRows = sh.table.map(function (r) {
      return "<tr><td><span class='dot " + ballColor(r.n) + "'></span>" + r.n + "</td><td class='num'>" + r.freq +
        "</td><td class='num'>" + r.omission + "</td><td class='num'>" + esc(fmt4(r.low_freq_score)) +
        "</td><td class='num'>" + esc(fmt4(r.omission_score)) + "</td><td class='num'>" + esc(fmt4(r.data_score)) + "</td></tr>";
    }).join("");
    document.getElementById("picks-content").innerHTML +=
      '<div class="card"><h2>歷年七字複式覆蓋數據（覆蓋優化會變版）</h2>' +
      "<p>結構覆蓋為主，歷年低頻同遺漏微調，每期隨數據更新；同新機七字複式嘅多角度加權係兩種唔同揀法。覆蓋分 " + esc(fmt4(sh.coverage_score)) +
      "、數據微調分 " + esc(fmt4(sh.data_score)) + "、總分 " + esc(fmt4(sh.total_score)) +
      "（候選池 " + esc(Number(sh.candidate_pool || 0).toLocaleString("en-US")) + " 組接近最優結構）。組合幾期跳去另一組近最優結構屬正常，唔係出錯。任何 7 個號碼每期中獎機會都係 " + (sh.prize_prob_pct || 3.1) + "%（包含 3 個或以上正選先有獎；2 個正選加特別號碼唔中獎），期望包含 " + (sh.expected || 0.857) + " 個正選，揀法唔提高機率。</p>" +
      "<table><tr><th>號碼</th><th class='num'>歷年頻率</th><th class='num'>遺漏</th><th class='num'>低頻分</th><th class='num'>遺漏分</th><th class='num'>數據分</th></tr>" +
      histRows + "</table></div>";
  }

  // ---- 49-era stats card ----
  var st49 = D.stats49 || {};
  if (st49.freq) {
    var rows49 = st49.freq.map(function (f) {
      return "<tr><td><span class='dot " + ballColor(f.n) + "'></span>" + f.n + "</td><td class='num'>" + f.count +
        "</td><td class='num'>" + f.omission + "</td><td class='num'>" + f.last50 + "</td><td class='num'>" + f.last30 +
        "</td><td class='num'>" + f.special + "</td></tr>";
    }).join("");
    var spTop = (st49.special_top || []).map(function (x) { return x[0] + "（" + x[1] + "）"; }).join("、");
    document.getElementById("stats-content").innerHTML +=
      '<div class="card"><h2>49 時代統計 — 歷年框架基準（2002 年起，' + st49.draws + ' 期）</h2>' +
      "<p>呢個就係歷年框架嘅推介基準（49 號時代至最新一期）；新機框架用第五代攪珠機時代，兩邊基準唔同。卡方 χ² = " + st49.chi_square_df48 + "（df=48）。特別號碼最常出現：" + spTop + "。</p>" +
      "<table><tr><th>號碼</th><th class='num'>出現次數</th><th class='num'>遺漏期數</th><th class='num'>近 50 期</th><th class='num'>近 30 期</th><th class='num'>特別號次數</th></tr>" +
      rows49 + "</table></div>";
  }

  // ---- Bar helper ----
  function barRow(label, value, max, suffix) {
    var pct = max > 0 ? Math.round(value / max * 100) : 0;
    return '<div class="bar-row"><span class="bar-label">' + label + '</span>' +
      '<span class="bar-track"><span class="bar-fill" style="width:' + pct + '%"></span></span>' +
      '<span class="bar-val">' + value + (suffix || "") + "</span></div>";
  }

  // ---- Structure ----
  function structureHtml(st, title) {
    if (!st) return "";
    var oddMax = Math.max.apply(null, st.odd_dist);
    var bigMax = Math.max.apply(null, st.big_dist);
    var sumMax = Math.max.apply(null, st.sum_buckets.map(function (b) { return b.count; }));
    var h = '<div class="card"><h2>' + title + "（" + st.draws + " 期）</h2>";
    h += "<h3>奇偶比分布（奇數個數）</h3>" + st.odd_dist.map(function (c, i) {
      return barRow(i + " 奇 " + (6 - i) + " 偶", c, oddMax, " 期");
    }).join("");
    h += "<h3>大小比分布（大 = 25–49）</h3>" + st.big_dist.map(function (c, i) {
      return barRow(i + " 大 " + (6 - i) + " 細", c, bigMax, " 期");
    }).join("");
    h += "<h3>和值分布</h3><p>平均和值 " + st.sum_mean + "，範圍 " + st.sum_min + "–" + st.sum_max + "。</p>" +
      st.sum_buckets.map(function (b) { return barRow(b.range, b.count, sumMax, " 期"); }).join("");
    h += "<h3>連號同區間</h3><p>有連號嘅期數佔 " + st.consec_rate + "%。五個區間（1–10／11–20／21–30／31–40／41–49）平均個數：" +
      st.zone_avg.join("、") + "。</p>";
    h += "<p>生日號碼集中：全部號碼 ≤31 嘅期數只有 " + st.all_le31 + " 期（共 " + st.draws +
      " 期），即係避開全部生日號碼可以減少同人分獎嘅機會，但唔影響中獎機率。</p></div>";
    return h;
  }
  document.getElementById("structure-content").innerHTML =
    structureHtml(D.structure_gen5, "組合結構 — 第五代攪珠機基準") +
    structureHtml(D.structure49, "組合結構 — 49 時代（歷年框架基準）");

  // ---- Randomness ----
  var rnd = D.randomness || {};
  var hotRows = (rnd.hot_backtests || []).map(function (b) {
    return "<tr><td>回望 " + b.lookback + " 期</td><td class='num'>" + b.draws + "</td><td class='num'>" + b.avg_hits + "</td><td class='num'>" + rnd.theory + "</td></tr>";
  }).join("");
  document.getElementById("randomness-content").innerHTML =
    '<div class="card"><h2>隨機性驗證</h2>' +
    "<p>第五代攪珠機基準期卡方檢驗：χ² = " + rnd.gen5_chi2 + "（df=48），p = " + rnd.gen5_p +
    "。白話講：如果開獎完全隨機，出現而家咁大或更大嘅頻率偏差嘅機會約 " + Math.round((rnd.gen5_p || 0) * 100) +
    "%，屬正常波動，冇證據顯示號碼唔隨機。</p>" +
    "<h3>熱門策略真回測</h3><p>策略：每期揀之前 N 期出現最多嘅 6 個號碼，量度平均命中，對照隨機期望 " + rnd.theory + "。</p>" +
    "<table><tr><th>策略</th><th class='num'>回測期數</th><th class='num'>平均命中</th><th class='num'>隨機期望</th></tr>" + hotRows + "</table>" +
    "<p>結論：熱門策略冇可靠咁贏過隨機期望，頻率偏差屬小樣本噪音。呢個係點解框架只用統計做結構紀律，唔聲稱預測。</p></div>";

  // ---- Full history ----
  var eh = D.era_history || {};
  var poolRows = (eh.pools || []).slice().reverse().map(function (x) {
    return "<tr><td>" + x.pool + " 個號碼池</td><td class='num'>" + x.draws + "</td></tr>";
  }).join("");
  function drawLine(d) {
    return "<p><strong>" + esc(d.issue) + "</strong> · " + wk(esc(d.date || "日期未載")) + "</p>" + balls(d.mains, d.extra);
  }
  var hs = D.history_sample || {};
  document.getElementById("history-content").innerHTML =
    '<div class="card"><h2>全歷史（1976 年至今，共 ' + D.total_draws + ' 期）</h2>' +
    "<table><tr><th>年代號碼池</th><th class='num'>期數</th></tr>" + poolRows + "</table>" +
    "<p>年代調整卡方檢驗（按各年代號碼池調整期望值）：χ² = " + eh.chi_square_df48 + "（df=48），p = " + eh.p_value +
    "。年代分界屬約略；全歷史含 49 號之前年代，只作參考，歷年框架推介基準只用 49 號時代起嘅期數。</p>" +
    "<h3>最近幾期</h3>" + (hs.latest || []).map(drawLine).join("") + "</div>";

  // ---- Generator ----
  var genState = {};
  function genGridHtml() {
    var h = '<div class="pick-grid">';
    for (var i = 1; i <= 49; i++) {
      var st = genState[i] || 0;
      var cls = st === 1 ? " include" : st === 2 ? " exclude" : "";
      h += '<button type="button" class="pick-btn' + cls + '" data-n="' + i + '">' + i + "</button>";
    }
    return h + "</div>";
  }
  document.getElementById("generator-content").innerHTML =
    '<div class="card"><h2>選號產生器</h2>' +
    "<p>撳號碼切換：普通 → 必選（綠）→ 排除（紅）→ 普通。條件只幫你避開熱門組合特徵、減少分獎風險，唔會提高中獎機率——任何 6 個號碼中頭獎機率都係 1/13,983,816。</p>" +
    '<div id="gen-grid">' + genGridHtml() + "</div>" +
    '<div class="controls">' +
    '<label>奇數個數 <select id="gen-odd"><option value="">不限</option><option>0</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></label>' +
    '<label>連號上限 <select id="gen-consec"><option value="5">不限</option><option value="0">0 對</option><option value="1">1 對</option><option value="2">2 對</option></select></label>' +
    '<label>和值下限 <input id="gen-smin" type="number" value="21" min="21" max="279"></label>' +
    '<label>和值上限 <input id="gen-smax" type="number" value="279" min="21" max="279"></label>' +
    '<label>產生注數 <select id="gen-count"><option>1</option><option>3</option><option>5</option><option>10</option></select></label>' +
    '<label><input id="gen-avoid31" type="checkbox"> 避開全部 ≤31（生日號碼）</label>' +
    '<button type="button" id="gen-run" class="action-btn">隨機產生組合</button>' +
    "</div>" +
    '<div id="gen-result"></div></div>';
  document.getElementById("gen-grid").addEventListener("click", function (e) {
    var b = e.target.closest(".pick-btn");
    if (!b) return;
    var n = +b.dataset.n;
    genState[n] = ((genState[n] || 0) + 1) % 3;
    b.className = "pick-btn" + (genState[n] === 1 ? " include" : genState[n] === 2 ? " exclude" : "");
  });
  document.getElementById("gen-run").addEventListener("click", function () {
    var inc = [], exc = [];
    for (var i = 1; i <= 49; i++) {
      if (genState[i] === 1) inc.push(i);
      if (genState[i] === 2) exc.push(i);
    }
    var oddSel = document.getElementById("gen-odd").value;
    var maxConsec = +document.getElementById("gen-consec").value;
    var smin = +document.getElementById("gen-smin").value || 21;
    var smax = +document.getElementById("gen-smax").value || 279;
    var count = +document.getElementById("gen-count").value;
    var avoid31 = document.getElementById("gen-avoid31").checked;
    var out = document.getElementById("gen-result");
    if (inc.length > 6) { out.innerHTML = "<p>必選號碼多過 6 個，請減少。</p>"; return; }
    function okCombo(c) {
      var s = c.slice().sort(function (a, b) { return a - b; });
      var sum = s.reduce(function (a, b) { return a + b; }, 0);
      if (sum < smin || sum > smax) return false;
      if (oddSel !== "" && s.filter(function (x) { return x % 2; }).length !== +oddSel) return false;
      var pairs = 0;
      for (var j = 0; j < 5; j++) if (s[j + 1] - s[j] === 1) pairs++;
      if (pairs > maxConsec) return false;
      if (avoid31 && s[5] <= 31) return false;
      return true;
    }
    var results = [];
    var tries = 0;
    while (results.length < count && tries < 200000) {
      tries++;
      var c = inc.slice();
      while (c.length < 6) {
        var x = 1 + Math.floor(Math.random() * 49);
        if (c.indexOf(x) < 0 && exc.indexOf(x) < 0) c.push(x);
      }
      if (okCombo(c)) results.push(c.sort(function (a, b) { return a - b; }));
    }
    if (!results.length) {
      out.innerHTML = "<p>條件太嚴，試咗好多次都組唔到，請放寬條件。</p>";
      return;
    }
    out.innerHTML = results.map(function (c, i) {
      return '<p class="set-name">組合 ' + (i + 1) + "</p>" + balls(c);
    }).join("") + "<p class='muted'>隨機產生，只係結構篩選，唔係預測。</p>";
  });

  // ---- Checker ----
  var recent20 = D.recent20 || [];
  var checkSel = {};
  document.getElementById("checker-content").innerHTML =
    '<div class="card"><h2>中獎比對</h2>' +
    '<label>對邊一期 <select id="chk-draw">' +
    recent20.map(function (d, i) {
      return '<option value="' + i + '">第 ' + esc(d.issue) + " 期 · " + wk(esc(d.date)) + "</option>";
    }).join("") + "</select></label>" +
    '<div id="chk-winning"></div>' +
    "<p>揀你買嘅 6 個號碼（已揀 <span id='chk-count'>0</span>/6）：</p>" +
    '<div class="pick-grid" id="chk-grid">' +
    Array.from({ length: 49 }, function (_, i) {
      return '<button type="button" class="pick-btn" data-n="' + (i + 1) + '">' + (i + 1) + "</button>";
    }).join("") + "</div>" +
    '<div id="chk-result"></div>' +
    "<p class='muted'>獎級：頭獎 6 個正選；二獎 5 個正選＋特別號碼；三獎 5 個；四獎 4 個＋特別號碼；五獎 4 個；六獎 3 個＋特別號碼；七獎 3 個。</p></div>";
  function chkRender() {
    var d = recent20[+document.getElementById("chk-draw").value] || {};
    document.getElementById("chk-winning").innerHTML = "<p>開獎號碼：</p>" + balls(d.mains, d.extra);
    var sel = Object.keys(checkSel).filter(function (k) { return checkSel[k]; }).map(Number);
    document.getElementById("chk-count").textContent = sel.length;
    var res = document.getElementById("chk-result");
    if (sel.length !== 6) { res.innerHTML = ""; return; }
    var hits = sel.filter(function (x) { return (d.mains || []).indexOf(x) >= 0; }).length;
    var extraHit = sel.indexOf(d.extra) >= 0;
    var prize = "無獎";
    if (hits === 6) prize = "頭獎";
    else if (hits === 5 && extraHit) prize = "二獎";
    else if (hits === 5) prize = "三獎";
    else if (hits === 4 && extraHit) prize = "四獎";
    else if (hits === 4) prize = "五獎";
    else if (hits === 3 && extraHit) prize = "六獎";
    else if (hits === 3) prize = "七獎";
    res.innerHTML = "<p>你嘅號碼：</p>" + balls(sel.sort(function (a, b) { return a - b; })) +
      "<p><strong>命中 " + hits + " 個正選" + (extraHit ? "＋特別號碼" : "") + " — " + prize + "</strong></p>";
  }
  document.getElementById("chk-draw").addEventListener("change", chkRender);
  document.getElementById("chk-grid").addEventListener("click", function (e) {
    var b = e.target.closest(".pick-btn");
    if (!b) return;
    var n = +b.dataset.n;
    var sel = Object.keys(checkSel).filter(function (k) { return checkSel[k]; });
    if (!checkSel[n] && sel.length >= 6) return;
    checkSel[n] = !checkSel[n];
    b.className = "pick-btn" + (checkSel[n] ? " include" : "");
    chkRender();
  });
  chkRender();

  // ---- Budget ----
  document.getElementById("budget-content").innerHTML =
    '<div class="card"><h2>預算紀律</h2>' +
    "<p>六合彩係娛樂開支，唔係投資。先定預算，輸咗唔追數。呢個計算器用你自己填嘅注數同金額，唔係本系統推介嘅成本——推介頁唔顯示成本。</p>" +
    '<div class="controls">' +
    '<label>每期注數 <input id="bud-tickets" type="number" value="1" min="1" max="100"></label>' +
    '<label>每注金額 HK$ <input id="bud-price" type="number" value="10" min="1" max="1000"></label>' +
    '<label>每月買幾多期 <input id="bud-draws" type="number" value="13" min="1" max="31"></label>' +
    "</div>" +
    '<div id="bud-result"></div>' +
    "<p>頭獎機率 1/13,983,816，買多啲注只係線性增加機會，期望回報仍然係負數。量力而為，唔好借錢買，唔好追數。</p>" +
    "<p class='muted'>如博彩影響生活，可致電平和基金熱線 1834 633 求助。</p></div>";
  function budRender() {
    var t = +document.getElementById("bud-tickets").value || 0;
    var price = +document.getElementById("bud-price").value || 0;
    var draws = +document.getElementById("bud-draws").value || 0;
    var perDraw = t * price;
    var perMonth = perDraw * draws;
    var perYear = perMonth * 12;
    var yearTickets = t * draws * 12;
    var odds = yearTickets > 0 ? Math.round(13983816 / yearTickets).toLocaleString("en-US") : "—";
    document.getElementById("bud-result").innerHTML =
      '<div class="big-stats">' +
      '<div class="stat"><div class="v">HK$' + perDraw.toLocaleString("en-US") + '</div><div class="k">每期</div></div>' +
      '<div class="stat"><div class="v">HK$' + perMonth.toLocaleString("en-US") + '</div><div class="k">每月</div></div>' +
      '<div class="stat"><div class="v">HK$' + perYear.toLocaleString("en-US") + '</div><div class="k">每年</div></div>' +
      "</div><p>買足一年（" + yearTickets + " 注），中頭獎機會約 1/" + odds + "。</p>";
  }
  ["bud-tickets", "bud-price", "bud-draws"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", budRender);
  });
  budRender();

})();
