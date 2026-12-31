# 香港六合彩量化分析系統 | HK Mark Six Analytics

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live site](https://img.shields.io/badge/Live-GitHub%20Pages-blue)](https://ai-quant-hk.github.io/hk-marksix-analytics/)

**網站（即時睇）**：https://ai-quant-hk.github.io/hk-marksix-analytics/

雙框架 v4 六合彩分析公開版（27/001 起）：新機框架（第五代攪珠機基準）中位組＋遺漏組＋新機七字複式（多角度加權，種子固定可重現）；歷年框架（49 號時代至最新一期）中位組＋低頻組＋歷年七字複式（覆蓋優化會變版）。共識號碼即四組入面出現兩次或以上。開獎後逐組覆盤、兩版累計分開對理論值量度，方向變更要證據達門檻先提出。唔顯示成本。

## 功能（11 個分頁）

- **本期推介**：雙框架各兩組＋各一組七字複式，連評分同中獎概率表
- **統計／組合結構／隨機性驗證**：號碼頻率、遺漏、奇偶同和值分布、卡方隨機性檢驗、熱門策略回測
- **全歷史**：1976 年至今 6,098 期、年代號碼池統計
- **選號產生器**：必選／排除、奇偶、連號、和值等條件即時生成組合
- **中獎比對／預算紀律**：輸入號碼即時對獎、預算計算連理性博彩提示
- **覆盤**：逐期命中、累計對理論值（連標準誤）、結構檢視結論

## 框架要點（v4 雙框架）

- 新機框架基準：第五代攪珠機時代數據（2026-05-05 起）；歷年框架基準：49 號時代（2002 年）至最新一期
- 每框架兩組（中位組＋遺漏組／低頻組），同框架重疊 ≤1；四組全域枚舉確定性評分
- 新機七字複式：多角度評分（種子按期數固定、可重現）；歷年七字複式：覆蓋優化會變版（候選池 167,690 組）
- 每期覆盤做結構合規檢查，兩版累計分開對理論值；舊版累計封存

## 誠實聲明

六合彩每期獨立隨機開獎，頭獎機率 1/13,983,816。任何統計分析都唔可以提高中獎機率；
回測顯示冇任何策略可靠地贏過隨機。系統價值係紀律、結構合規同量度覆盤，唔係預測優勢。
唔顯示成本，唔係投注建議。

## 結構

- `index.html` / `style.css` / `app.js` — 靜態網站（11 個分頁，互動功能喺瀏覽器運行）
- `data.js` — 由分析帳本產生嘅數據快照（每期覆盤後更新）
- `build_site.py` — 由帳本重新產生 `data.js` 嘅腳本

數據來源：香港賽馬會六合彩開獎紀錄。

## 相關項目

- [香港賽馬量化分析系統](https://ai-quant-hk.github.io/hk-racing-analytics/) — 賽前分析、臨場版、逐場覆盤
- [雙色球量化分析系統](https://ai-quant-hk.github.io/ssq-analytics/) — 雙色球四組推介、結構分析、對獎預算

## English

HK Mark Six Analytics is a statistical analysis framework for the Hong Kong
Mark Six lottery: four structured picks plus a 7-number multiple per draw,
post-draw reviews measured against random-baseline theory, randomness tests
(chi-square), full draw history since 1976, a combination generator and a
prize checker. Analysis cannot raise winning odds (jackpot 1/13,983,816);
the value is discipline, structural compliance and measured review.

Keywords: Hong Kong Mark Six, lottery statistics, number frequency, omission,
chi-square randomness test, HKJC.

## 授權

MIT License，見 [LICENSE](LICENSE)。
