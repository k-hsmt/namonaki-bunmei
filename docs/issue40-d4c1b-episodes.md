# Issue #40 D4c-1b｜既存のエピソードと地域の記録の読み取り（年代記の読み比べと同じ期間）

- 補足調査（D4c-1 Humanレビュー Q3）。`scripts/audit-issue40-d4c1b-episodes.mjs` が書き出した。表示の試作のみ：新しい記録の生成・世界への作用・保存の形式の変更・乱数の消費はない。
- base（p134-L1-up-C2）の世界。既存のエピソード（D3a 食糧・D3b 交易・D3c 災害の復旧・D3d 社会の変容）と地域の記録を、年の順に並べる。
- エピソードは `episodesAt(状態, 期間の終わり)` で読む。各段階はその年に表示し、状態は期間の終わりの時点で分かっていたもの（それより後の情報は使わない）。
- 地区は記録の題名の最初の語（川辺・丘陵・入り江）、または対象のID（building:river-…、housing:hill-…）から読む。

## desert-1（seed 3）2150〜2500年

### 年の順の一覧（base）

- 「地域［地区］」は地域の記録。「〈…〉」はエピソードの段階。「← 引用」はその記録を根拠に挙げたエピソード。

- 2151 　〈食糧 food-1965〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：台帳 economy.districts.0.coverage<0.9@2151
- 2156 地域［入り江］入り江の家屋が再利用される（building-reused） id 2156-774
- 2157 地域［川辺］川辺の食糧不足が続く（—） id 2157-775
- 2163 文明〔交流〕物々交換の道が伸びる id 2163-776
- 2169 地域［川辺］川辺の食糧不足が続く（—） id 2169-777
- 2192 文明〔人々〕遠方から旅人が訪れる id 2192-778
- 2195 地域［入り江］入り江の食糧不足が続く（—） id 2195-779
- 2204 文明〔知恵〕器を焼く窯が改良される id 2204-780
- 2204 地域［川辺］川辺の食糧不足が続く（—） id 2204-781
- 2206 地域［丘陵］丘陵の食糧不足が続く（—） id 2206-782
- 2206 地域［入り江］入り江の食糧不足が続く（—） id 2206-783
- 2208 地域［丘陵］丘陵の畑が使われなくなる（building-abandoned） id 2208-784
- 2208 地域［入り江］入り江の家屋が使われなくなる（building-abandoned） id 2208-785
- 2208 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 2208-786
- 2208 地域［入り江］入り江で住宅街区の利用が減る（housing-underused） id 2208-787
- 2209 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 2209-788
- 2209〜2211 地域［入り江］入り江で住宅街区の利用が減る〔まとめ：2件〕 ids 2209-789, 2211-790
- 2212 地域［川辺］川辺へ住まいを移す人々（—） id 2212-791
- 2212 地域［入り江］入り江で住宅街区の利用が減る（housing-underused） id 2212-792
- 2214 地域［川辺］川辺へ住まいを移す人々（—） id 2214-793
- 2216 地域［丘陵］丘陵の食糧不足が続く（—） id 2216-794
- 2216 地域［入り江］入り江の食糧不足が続く（—） id 2216-795
- 2217 文明〔選択〕各集落の判断に任せる id 2217-796
- 2217 地域［川辺］川辺の食糧不足が続く（—） id 2217-797
- 2218 地域［丘陵］丘陵の家屋が使われなくなる（building-abandoned） id 2218-798
- 2218 地域［入り江］入り江の畑が使われなくなる（building-abandoned） id 2218-799
- 2218 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 2218-800
- 2218 地域［入り江］入り江で住宅街区の利用が減る（housing-underused） id 2218-801
- 2220 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 2220-802
- 2221 地域［川辺］川辺の食糧不足が続く（—） id 2221-803
- 2221 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 2221-804
- 2222 地域［入り江］入り江の食糧不足が続く（—） id 2222-805
- 2225 地域［丘陵］丘陵の食糧不足が続く（—） id 2225-806
- 2226 地域［入り江］入り江の食糧不足が続く（—） id 2226-807
- 2226 地域［川辺］川辺へ住まいを移す人々（—） id 2226-808
- 2236 地域［川辺］川辺の食糧不足が続く（—） id 2236-809
- 2236 地域［丘陵］丘陵の食糧不足が続く（—） id 2236-810
- 2238 地域［川辺］川辺の家屋が使われなくなる（building-abandoned） id 2238-811
- 2238〜2239 地域［川辺］川辺で住宅街区の利用が減る〔まとめ：2件〕 ids 2238-812, 2239-813
- 2240 地域［入り江］入り江へ住まいを移す人々（—） id 2240-814
- 2240 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 2240-815
- 2242 地域［丘陵］丘陵へ住まいを移す人々（—） id 2242-816
- 2243 地域［入り江］入り江の食糧不足が続く（—） id 2243-817
- 2244 文明〔交流〕物々交換の道が伸びる id 2244-818
- 2245 地域［丘陵］丘陵の食糧不足が続く（—） id 2245-819
- 2252 地域［入り江］入り江の食糧不足が続く（—） id 2252-820
- 2257 地域［川辺］川辺の食糧不足が続く（—） id 2257-821
- 2259 地域［入り江］入り江へ住まいを移す人々（—） id 2259-822
- 2261 地域［丘陵］丘陵の食糧不足が続く（—） id 2261-823
- 2271 地域［川辺］川辺の食糧不足が続く（—） id 2271-824
- 2272 地域［丘陵］丘陵へ住まいを移す人々（—） id 2272-825
- 2278 地域［入り江］入り江へ住まいを移す人々（—） id 2278-826
- 2279〜2284 地域［川辺］川辺の食糧不足が続く〔まとめ：2件〕 ids 2279-827, 2284-828
- 2285 文明〔災厄〕大きな火災が住まいを焼く id 2285-829　← 引用：recovery-2285
- 2285 地域［丘陵］丘陵へ住まいを移す人々（—） id 2285-830
- 2285 地域［川辺］川辺の家屋が損傷する（building-damaged） id 2285-831　← 引用：recovery-2285
- 2285 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 2285-832　← 引用：recovery-2285
- 2285 　〈災害の復旧 recovery-2285〉始まり　対象：building:river-bank-2（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2285-829、記録 2285-831、記録 2285-832
- 2286〜2287 地域［川辺］川辺で住宅街区の利用が減る〔まとめ：2件〕 ids 2286-833, 2287-834
- 2290 地域［丘陵］丘陵の食糧不足が続く（—） id 2290-835
- 2291 地域［川辺］川辺の食糧不足が続く（—） id 2291-836
- 2293 地域［入り江］入り江の食糧不足が続く（—） id 2293-837
- 2293 地域［川辺］川辺の畑が使われなくなる（building-abandoned） id 2293-838
- 2293〜2294 地域［川辺］川辺で住宅街区の利用が減る〔まとめ：2件〕 ids 2293-839, 2294-840
- 2295 地域［丘陵］丘陵へ住まいを移す人々（—） id 2295-841
- 2295〜2296 地域［川辺］川辺で住宅街区の利用が減る〔まとめ：2件〕 ids 2295-842, 2296-843
- 2297 文明〔危機〕飢えの季節が訪れる id 2297-844　← 引用：food-1965
- 2297 地域［入り江］入り江へ住まいを移す人々（—） id 2297-845
- 2297 　〈食糧 food-1965〉見直し（famine）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：記録 2297-844
- 2298 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 2298-846
- 2299 文明〔暮らし〕布の染め方が変わる id 2299-847
- 2299 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 2299-848
- 2300 地域［川辺］川辺で住宅街区が廃墟となる（housing-ruined） id 2300-849　← 引用：recovery-2285
- 2300 　〈災害の復旧 recovery-2285〉見直し（object-abandoned）　対象：building:river-bank-2（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2300-849、記録 2285-832
- 2301 地域［川辺］川辺の家屋が使われなくなる（building-abandoned） id 2301-850　← 引用：recovery-2285
- 2301 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 2301-851
- 2301 　〈災害の復旧 recovery-2285〉見直し（object-abandoned）　対象：building:river-bank-2（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2301-850、記録 2285-831
- 2302 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 2302-852
- 2302 　〈災害の復旧 recovery-2285〉断念（left-in-ruin）　対象：building:river-bank-2（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2301-850、記録 2300-849
- 2305 文明〔自然〕大河が堤を越える id 2305-853　← 引用：recovery-2305
- 2305 地域［川辺］川辺と丘陵を結ぶ往来が途絶える（—） id 2305-854　← 引用：trade-2305
- 2305 地域［川辺］川辺と入り江を結ぶ往来が途絶える（—） id 2305-855　← 引用：trade-2305
- 2305 地域［川辺］川辺の橋が損傷する（building-damaged） id 2305-856　← 引用：recovery-2305
- 2305 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 2305-857　← 引用：recovery-2305
- 2305 　〈交易 trade-2305〉始まり　対象：交易路:0・交易路:1　根拠：記録 2305-854、記録 2305-855
- 2305 　〈災害の復旧 recovery-2305〉始まり　対象：building:river-bank-7（川辺）・housing:river-residential-00002（川辺）　根拠：記録 2305-853、記録 2305-856、記録 2305-857
- 2306 文明〔選択〕渡し舟で行き来する id 2306-858
- 2306 地域［川辺］川辺へ住まいを移す人々（—） id 2306-859
- 2308 　〈交易 trade-2305〉見直し（route-reopened）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.blocked=false@2308
- 2309 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 2309-860　← 引用：recovery-2305
- 2309 　〈交易 trade-2305〉見直し（trade-resumed）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.traded-since-2308@2309
- 2309 　〈災害の復旧 recovery-2305〉対応の開始（repair）　対象：building:river-bank-7（川辺）・housing:river-residential-00002（川辺）　対応：repair　根拠：記録 2309-860、記録 2305-857
- 2311 地域［丘陵］丘陵の食糧不足が続く（—） id 2311-861
- 2312 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 2312-862
- 2313 地域［川辺］川辺の家屋が再利用される（building-reused） id 2313-863
- 2315 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 2315-864
- 2319 文明〔人々〕離れた集落同士の婚姻が増える id 2319-865
- 2319 　〈食糧 food-1965〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：台帳 economy.districts.coverage>=0.9x5@2319
- 2321 地域［川辺］川辺の畑が再利用される（building-reused） id 2321-866
- 2321 　〈食糧 food-1965〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：台帳 economy.districts.2.coverage<0.9@2321
- 2329 地域［川辺］川辺の家屋が再利用される（building-reused） id 2329-867
- 2329 　〈交易 trade-2305〉解決（relation-stable）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.traded-within-20@2329、台帳 episode.trade.trading@2309
- 2331 地域［入り江］入り江の食糧不足が続く（—） id 2331-868
- 2331 地域［川辺］川辺へ住まいを移す人々（—） id 2331-869
- 2337 地域［川辺］川辺の橋が修繕される（building-repaired） id 2337-870　← 引用：recovery-2305
- 2337 　〈災害の復旧 recovery-2305〉見直し（object-repaired）　対象：building:river-bank-7（川辺）・housing:river-residential-00002（川辺）　対応：repair　根拠：記録 2337-870、記録 2305-856
- 2338 　〈災害の復旧 recovery-2305〉解決（restored）　対象：building:river-bank-7（川辺）・housing:river-residential-00002（川辺）　対応：repair　根拠：記録 2337-870、記録 2309-860
- 2340 文明〔暮らし〕出産を助ける経験が語り継がれる id 2340-871
- 2340 文明〔継承〕看病と衛生の知恵が根づく id 2340-872
- 2341 文明〔知恵〕道具づくりに新しい工夫が生まれる id 2341-873
- 2341 　〈食糧 food-1965〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：台帳 economy.districts.coverage>=0.9x5@2341
- 2342 　〈食糧 food-1965〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（1966-729）　根拠：台帳 economy.districts.1.coverage<0.9@2342
- 2345 地域［川辺］川辺へ住まいを移す人々（—） id 2345-874
- 2349 文明〔知恵〕数を記すしるしが使われ始める id 2349-875
- 2349 地域［川辺］川辺へ住まいを移す人々（—） id 2349-876
- 2350 地域［川辺］川辺と丘陵が交易路を共同で維持する（—） id 2350-877　← 引用：food-1965, trade-2350
- 2350 　〈食糧 food-1965〉対応の変更（to-trade-supplement）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（2350-877）　根拠：記録 2350-877
- 2350 　〈交易 trade-2350〉始まり　対象：交易路:0　根拠：記録 2350-877
- 2351 　〈交易 trade-2350〉対応の開始（joint-upkeep）　対象：交易路:0　対応：joint-upkeep（2350-877）　根拠：記録 2350-877
- 2352 文明〔知恵〕道具づくりに新しい工夫が生まれる id 2352-878
- 2353 文明〔自然〕丘の斜面が崩れる id 2353-879
- 2358 文明〔社会〕集落を越えた話し合いが始まる id 2358-880
- 2360 地域［入り江］入り江の食糧不足が続く（—） id 2360-881
- 2360 地域［川辺］川辺へ住まいを移す人々（—） id 2360-882
- 2367 　〈食糧 food-1965〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（2350-877）　根拠：台帳 economy.districts.coverage>=0.9x5@2367
- 2370 地域［川辺］川辺と丘陵の共同管理が休止する（—） id 2370-883　← 引用：trade-2350
- 2370 　〈食糧 food-1965〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（2350-877）　根拠：台帳 economy.districts.1.coverage<0.9@2370
- 2370 　〈交易 trade-2350〉対応の失敗（upkeep-lapsed）　対象：交易路:0　対応：joint-upkeep（2350-877）　根拠：記録 2370-883、記録 2350-877
- 2371 　〈交易 trade-2350〉見直し（trade-resumed）　対象：交易路:0　対応：joint-upkeep（2350-877）　根拠：台帳 economy.routes.traded-since-2370@2371
- 2373 地域［川辺］川辺へ住まいを移す人々（—） id 2373-884
- 2377 地域［川辺］川辺と丘陵が交易路を共同で維持する（—） id 2377-885　← 引用：trade-2350
- 2377 　〈交易 trade-2350〉対応の開始（joint-upkeep）　対象：交易路:0　対応：joint-upkeep（2377-885）　根拠：記録 2377-885
- 2383 文明〔文化〕墓地の場所をめぐり話し合う id 2383-886
- 2383 地域［川辺］川辺と丘陵の共同管理が休止する（—） id 2383-887　← 引用：trade-2350
- 2383 　〈交易 trade-2350〉対応の失敗（upkeep-lapsed）　対象：交易路:0　対応：joint-upkeep（2377-885）　根拠：記録 2383-887、記録 2377-885
- 2384 　〈交易 trade-2350〉見直し（trade-resumed）　対象：交易路:0　対応：joint-upkeep（2377-885）　根拠：台帳 economy.routes.traded-since-2383@2384
- 2386 文明〔災厄〕大きな火災が住まいを焼く id 2386-888　← 引用：recovery-2386
- 2386 地域［川辺］川辺の家屋が損傷する（building-damaged） id 2386-889　← 引用：recovery-2386
- 2386 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 2386-890　← 引用：recovery-2386
- 2386 　〈災害の復旧 recovery-2386〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2386-888、記録 2386-889、記録 2386-890
- 2389 地域［川辺］川辺と丘陵が交易路を共同で維持する（—） id 2389-891　← 引用：trade-2350
- 2389 　〈交易 trade-2350〉対応の開始（joint-upkeep）　対象：交易路:0　対応：joint-upkeep（2389-891）　根拠：記録 2389-891
- 2390 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 2390-892　← 引用：recovery-2386
- 2390 　〈災害の復旧 recovery-2386〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2390-892、記録 2386-890
- 2393 　〈食糧 food-1965〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（2350-877）　根拠：台帳 economy.districts.coverage>=0.9x5@2393
- 2394 地域［川辺］川辺の家屋が修繕される（building-repaired） id 2394-893　← 引用：recovery-2386
- 2394 　〈災害の復旧 recovery-2386〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2394-893、記録 2386-889
- 2395 地域［入り江］入り江の家屋が再利用される（building-reused） id 2395-894
- 2395 　〈災害の復旧 recovery-2386〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2394-893、記録 2390-892
- 2400 地域［丘陵］丘陵の家屋が再利用される（building-reused） id 2400-895
- 2403 地域［入り江］入り江の畑が再利用される（building-reused） id 2403-896
- 2404 　〈交易 trade-2350〉解決（relation-stable）　対象：交易路:0　対応：joint-upkeep（2389-891）　根拠：台帳 economy.routes.traded-within-20@2404、台帳 episode.trade.trading@2384
- 2408 地域［丘陵］丘陵の畑が再利用される（building-reused） id 2408-897
- 2409 文明〔知恵〕水を分けるための溝が掘られる id 2409-898
- 2409 文明〔継承〕水路と堤の管理が根づく id 2409-899
- 2413 　〈食糧 food-1965〉解決（supply-stable）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（2350-877）　根拠：台帳 economy.districts.coverage>=0.9@2413、台帳 episode.food.recovering@2393
- 2414 文明〔交流〕物々交換の道が伸びる id 2414-900
- 2415 文明〔疫病〕熱病が集落を巡る id 2415-901
- 2416 地域［丘陵］丘陵の家屋が再利用される（building-reused） id 2416-902
- 2425 文明〔暮らし〕遠来の種が畑に根づく id 2425-903
- 2443 文明〔交流〕定期的な市が立つ id 2443-904
- 2448 地域［川辺］川辺と丘陵の共同管理が休止する（—） id 2448-905　← 引用：trade-2448
- 2448 　〈交易 trade-2448〉始まり　対象：交易路:0　根拠：記録 2448-905
- 2449 　〈交易 trade-2448〉見直し（trade-resumed）　対象：交易路:0　根拠：台帳 economy.routes.traded-since-2448@2449
- 2453 文明〔災厄〕大きな火災が住まいを焼く id 2453-906　← 引用：recovery-2453
- 2453 地域［川辺］川辺の家屋が損傷する（building-damaged） id 2453-907　← 引用：recovery-2453
- 2453 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 2453-908　← 引用：recovery-2453
- 2453 　〈災害の復旧 recovery-2453〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 2453-906、記録 2453-907、記録 2453-908
- 2457 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 2457-909　← 引用：recovery-2453
- 2457 　〈災害の復旧 recovery-2453〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2457-909、記録 2453-908
- 2460 文明〔継承〕寄り合いの制度が失われる id 2460-910
- 2461 文明〔知恵〕職人たちが弟子を集める id 2461-911
- 2467 地域［川辺］川辺の家屋が修繕される（building-repaired） id 2467-912　← 引用：recovery-2453
- 2467 　〈災害の復旧 recovery-2453〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2467-912、記録 2453-907
- 2468 　〈災害の復旧 recovery-2453〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 2467-912、記録 2457-909
- 2469 　〈交易 trade-2448〉解決（relation-stable）　対象：交易路:0　根拠：台帳 economy.routes.traded-within-20@2469、台帳 episode.trade.trading@2449
- 2476 文明〔暮らし〕布の染め方が変わる id 2476-913
- 2479 文明〔人々〕遠方から旅人が訪れる id 2479-914
- 2480 文明〔選択〕しばらく距離を置く id 2480-915
- 2484 地域［川辺］川辺の食糧不足が続く（—） id 2484-916　← 引用：food-2484
- 2484 　〈食糧 food-2484〉始まり　対象：地区:川辺　根拠：記録 2484-916
- 2486 地域［丘陵］丘陵へ住まいを移す人々（—） id 2486-917
- 2497 地域［川辺］川辺へ住まいを移す人々（—） id 2497-918
- 2497 　〈食糧 food-2484〉見直し（supply-recovering）　対象：地区:川辺　根拠：台帳 economy.districts.coverage>=0.9x5@2497

### エピソードの一覧（期間の終わりの時点）

| エピソード | 種類 | 対象 | 始まり | 出典の記録 | 段階（年:種類） | 期間の終わりの状態 |
|---|---|---|---|---|---|---|
| food-1965 | 食糧 | 地区:川辺・地区:丘陵・地区:入り江 | 1965 | 1965-728 | 1965:始まり / 1966:対応の開始(decision:share-stores) / 1971:見直し(supply-recovering) / 1979:見直し(supply-relapsed) / 1987:見直し(shortage-spread) / 1996:見直し(supply-recovering) / 2000:見直し(supply-relapsed) / 2005:見直し(shortage-spread) / 2031:見直し(supply-recovering) / 2032:見直し(supply-relapsed) / 2052:見直し(supply-recovering) / 2054:見直し(supply-relapsed) / 2132:見直し(supply-recovering) / 2133:見直し(supply-relapsed) / 2149:見直し(supply-recovering) / 2151:見直し(supply-relapsed) / 2297:見直し(famine) / 2319:見直し(supply-recovering) / 2321:見直し(supply-relapsed) / 2341:見直し(supply-recovering) / 2342:見直し(supply-relapsed) / 2350:対応の変更(to-trade-supplement) / 2367:見直し(supply-recovering) / 2370:見直し(supply-relapsed) / 2393:見直し(supply-recovering) / 2413:解決(supply-stable) | 解決（2413） |
| recovery-2285 | 災害の復旧 | building:river-bank-2（川辺）・housing:river-residential-00001（川辺） | 2285 | 2285-829, 2285-831, 2285-832 | 2285:始まり / 2300:見直し(object-abandoned) / 2301:見直し(object-abandoned) / 2302:断念(left-in-ruin) | 断念（2302） |
| trade-2305 | 交易 | 交易路:0・交易路:1 | 2305 | 2305-854, 2305-855 | 2305:始まり / 2308:見直し(route-reopened) / 2309:見直し(trade-resumed) / 2329:解決(relation-stable) | 解決（2329） |
| recovery-2305 | 災害の復旧 | building:river-bank-7（川辺）・housing:river-residential-00002（川辺） | 2305 | 2305-853, 2305-856, 2305-857 | 2305:始まり / 2309:対応の開始(repair) / 2337:見直し(object-repaired) / 2338:解決(restored) | 解決（2338） |
| trade-2350 | 交易 | 交易路:0 | 2350 | 2350-877 | 2350:始まり / 2351:対応の開始(joint-upkeep) / 2370:対応の失敗(upkeep-lapsed) / 2371:見直し(trade-resumed) / 2377:対応の開始(joint-upkeep) / 2383:対応の失敗(upkeep-lapsed) / 2384:見直し(trade-resumed) / 2389:対応の開始(joint-upkeep) / 2404:解決(relation-stable) | 解決（2404） |
| recovery-2386 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺） | 2386 | 2386-888, 2386-889, 2386-890 | 2386:始まり / 2390:対応の開始(repair) / 2394:見直し(object-repaired) / 2395:解決(restored) | 解決（2395） |
| trade-2448 | 交易 | 交易路:0 | 2448 | 2448-905 | 2448:始まり / 2449:見直し(trade-resumed) / 2469:解決(relation-stable) | 解決（2469） |
| recovery-2453 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺） | 2453 | 2453-906, 2453-907, 2453-908 | 2453:始まり / 2457:対応の開始(repair) / 2467:見直し(object-repaired) / 2468:解決(restored) | 解決（2468） |
| food-2484 | 食糧 | 地区:川辺 | 2484 | 2484-916 | 2484:始まり / 2497:見直し(supply-recovering) | 継続中 |

### 読み取りの確認（base、この期間）

- 不足の記録（「…の食糧不足が続く」）：30件。食糧のエピソードの始まり：1件、広がり（shortage-spread）：0件。
- 確認できた対応（response-started / changed）：2350 food-1965 trade-supplement（2350-877）；2309 recovery-2305 repair；2351 trade-2350 joint-upkeep（2350-877）；2377 trade-2350 joint-upkeep（2377-885）；2389 trade-2350 joint-upkeep（2389-891）；2390 recovery-2386 repair；2457 recovery-2453 repair
- 対応の失敗：2370 trade-2350；2383 trade-2350。断念：2302 recovery-2285
- 移住の記録（「…へ住まいを移す人々」）：19件。建物・住宅の変化の記録：56件。
- 回復・解決：2319 food-1965 reassessed(supply-recovering)；2341 food-1965 reassessed(supply-recovering)；2367 food-1965 reassessed(supply-recovering)；2393 food-1965 reassessed(supply-recovering)；2413 food-1965 resolved(supply-stable)；2329 trade-2305 resolved(relation-stable)；2338 recovery-2305 resolved(restored)；2404 trade-2350 resolved(relation-stable)；2395 recovery-2386 resolved(restored)；2469 trade-2448 resolved(relation-stable)；2468 recovery-2453 resolved(restored)；2497 food-2484 reassessed(supply-recovering)
- 地域の記録 113件のうち、どのエピソードにも引用されないもの：88件（多い順：食糧不足が続く 29、housing-underused 21、住まいを移す人々 19、building-reused 9、building-abandoned 6、housing-reused 2、housing-vacated 1、housing-repaired 1）。
- 二つ以上のエピソードに引用された記録：2350-877（川辺と丘陵が交易路を共同で維持する）：food-1965・trade-2350

### 静かな年（4設定）

| 設定 | 文明の記録のない年 | 記録が一つもない年 | 文明の記録のない最長の連続 | 記録が一つもない最長の連続 | 文明の記録のない連続 ≥50年・≥100年 | 記録のない連続 ≥50年・≥100年 |
|---|---|---|---|---|---|---|
| base | 321／351 | 247／351 | 40（2245〜2284） | 22（2170〜2191） | 0・0 | 0・0 |
| H1 | 311／351 | 245／351 | 27（2277〜2303） | 17（2414〜2430） | 0・0 | 0・0 |
| W1 | 316／351 | 245／351 | 38（2162〜2199） | 28（2172〜2199） | 0・0 | 0・0 |
| H1W | 318／351 | 246／351 | 70（2290〜2359） | 16（2412〜2427） | 1・0 | 0・0 |

## tundra-6（seed 115）4150〜4500年

### 年の順の一覧（base）

- 「地域［地区］」は地域の記録。「〈…〉」はエピソードの段階。「← 引用」はその記録を根拠に挙げたエピソード。

- 4155 文明〔疫病〕熱病が集落を巡る id 4155-1272
- 4156 文明〔文化〕遠くの祈りの場所へ向かう人が現れる id 4156-1273
- 4156 地域［川辺］川辺の食糧不足が続く（—） id 4156-1274
- 4156 地域［丘陵］丘陵へ住まいを移す人々（—） id 4156-1275
- 4157 文明〔交流〕定期的な市が立つ id 4157-1276
- 4157 地域［入り江］入り江へ住まいを移す人々（—） id 4157-1277
- 4158 文明〔文化〕旅する語り部が集落を訪れる id 4158-1278
- 4161 文明〔人々〕離れた集落同士の婚姻が増える id 4161-1279
- 4163 地域［川辺］川辺へ住まいを移す人々（—） id 4163-1280
- 4189 地域［丘陵］丘陵の食糧不足が続く（—） id 4189-1281
- 4202 　〈食糧 food-3810〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　根拠：台帳 economy.districts.coverage>=0.9x5@4202
- 4203 　〈食糧 food-3810〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　根拠：台帳 economy.districts.1.coverage<0.9@4203
- 4205 文明〔暮らし〕出産を助ける経験が語り継がれる id 4205-1282
- 4207 地域［川辺］川辺の食糧不足が続く（—） id 4207-1283
- 4207 地域［入り江］入り江の食糧不足が続く（—） id 4207-1284
- 4216 地域［丘陵］丘陵の食糧不足が続く（—） id 4216-1285
- 4218 地域［入り江］入り江の食糧不足が続く（—） id 4218-1286
- 4218 地域［丘陵］丘陵の家屋が使われなくなる（building-abandoned） id 4218-1287
- 4218 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4218-1288
- 4220 地域［川辺］川辺へ住まいを移す人々（—） id 4220-1289
- 4226 地域［入り江］入り江へ住まいを移す人々（—） id 4226-1290
- 4228 地域［川辺］川辺の食糧不足が続く（—） id 4228-1291
- 4231 地域［川辺］川辺の畑が使われなくなる（building-abandoned） id 4231-1292
- 4231 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4231-1293
- 4237 地域［入り江］入り江の食糧不足が続く（—） id 4237-1294
- 4240 文明〔人々〕遠方から旅人が訪れる id 4240-1295
- 4240 地域［川辺］川辺の食糧不足が続く（—） id 4240-1296
- 4240 地域［入り江］入り江の家屋が使われなくなる（building-abandoned） id 4240-1297
- 4240 地域［入り江］入り江で住宅街区の利用が減る（housing-underused） id 4240-1298
- 4241 文明〔選択〕迎え入れて共に暮らす id 4241-1299
- 4241 地域［入り江］入り江で住宅街区の利用が減る（housing-underused） id 4241-1300
- 4242 地域［丘陵］丘陵の食糧不足が続く（—） id 4242-1301
- 4242 地域［川辺］川辺の家屋が使われなくなる（building-abandoned） id 4242-1302
- 4242 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4242-1303
- 4244 地域［丘陵］丘陵の畑が使われなくなる（building-abandoned） id 4244-1304
- 4244〜4246 地域［丘陵］丘陵で住宅街区の利用が減る〔まとめ：2件〕 ids 4244-1305, 4246-1306
- 4247 地域［入り江］入り江の食糧不足が続く（—） id 4247-1307
- 4247 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4247-1308
- 4248 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4248-1309
- 4249 地域［入り江］入り江の畑が使われなくなる（building-abandoned） id 4249-1310
- 4249 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4249-1311
- 4250 地域［川辺］川辺の食糧不足が続く（—） id 4250-1312
- 4250 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4250-1313
- 4252 地域［川辺］川辺の集会所が使われなくなる（building-abandoned） id 4252-1314
- 4252 地域［丘陵］丘陵の家屋が使われなくなる（building-abandoned） id 4252-1315
- 4252 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4252-1316
- 4252 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4252-1317
- 4253 地域［入り江］入り江の食糧不足が続く（—） id 4253-1318
- 4253 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4253-1319
- 4253 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4253-1320
- 4254 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4254-1321
- 4256 地域［丘陵］丘陵の食糧不足が続く（—） id 4256-1322
- 4256 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4256-1323
- 4256 地域［川辺］川辺の寄り合いの空地が草に覆われ始める（public-space-overgrown） id 4256-1324
- 4257 地域［入り江］入り江の家屋が使われなくなる（building-abandoned） id 4257-1325
- 4257 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4257-1326
- 4258 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4258-1327
- 4259 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4259-1328
- 4259 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4259-1329
- 4259 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4259-1330
- 4260 地域［川辺］川辺の穀物庫が使われなくなる（building-abandoned） id 4260-1331
- 4260 地域［丘陵］丘陵の集会所が使われなくなる（building-abandoned） id 4260-1332
- 4260 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4260-1333
- 4260 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4260-1334
- 4261 文明〔交流〕渡し舟が定期的に出るようになる id 4261-1335
- 4261 文明〔継承〕継続した交易網が根づく id 4261-1336
- 4261 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4261-1337
- 4261 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4261-1338
- 4262 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4262-1339
- 4262 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4262-1340
- 4262 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4262-1341
- 4263 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4263-1342
- 4263 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4263-1343
- 4263 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4263-1344
- 4264 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4264-1345
- 4264 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4264-1346
- 4264 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4264-1347
- 4265 地域［入り江］入り江の集会所が使われなくなる（building-abandoned） id 4265-1348
- 4265 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4265-1349
- 4265 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4265-1350
- 4265 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4265-1351
- 4266 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4266-1352
- 4266 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4266-1353
- 4266 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4266-1354
- 4267 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4267-1355
- 4267 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4267-1356
- 4267 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4267-1357
- 4268 地域［川辺］川辺の仕事場が使われなくなる（building-abandoned） id 4268-1358
- 4268 地域［丘陵］丘陵の穀物庫が使われなくなる（building-abandoned） id 4268-1359
- 4268 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4268-1360
- 4268 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 4268-1361
- 4269 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4269-1362
- 4269 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4269-1363
- 4269 地域［入り江］入り江で住宅街区が空き家になる（housing-vacated） id 4269-1364
- 4270 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4270-1365
- 4270 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4270-1366
- 4271 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4271-1367
- 4271 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4271-1368
- 4272 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4272-1369
- 4273 地域［入り江］入り江の穀物庫が使われなくなる（building-abandoned） id 4273-1370
- 4273 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4273-1371
- 4273 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4273-1372
- 4274 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4274-1373
- 4274 地域［丘陵］丘陵で住宅街区が空き家になる（housing-vacated） id 4274-1374
- 4276 地域［丘陵］丘陵の仕事場が使われなくなる（building-abandoned） id 4276-1375
- 4276 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4276-1376
- 4277 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4277-1377
- 4278 地域［入り江］入り江が町と呼ばれるようになる（—） id 4278-1378
- 4279 地域［川辺］川辺の食糧不足が続く（—） id 4279-1379
- 4280 地域［丘陵］丘陵の食糧不足が続く（—） id 4280-1380
- 4281 文明〔交流〕物々交換の道が伸びる id 4281-1381
- 4281 地域［川辺］川辺の橋が使われなくなる（building-abandoned） id 4281-1382
- 4281 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 4281-1383
- 4282 地域［入り江］入り江の仕事場が使われなくなる（building-abandoned） id 4282-1384
- 4282〜4283 地域［川辺］川辺で住宅街区の利用が減る〔まとめ：2件〕 ids 4282-1385, 4283-1386
- 4283 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4283-1387
- 4284 地域［入り江］入り江へ住まいを移す人々（—） id 4284-1388
- 4284 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4284-1389
- 4285 文明〔文化〕旅する語り部が集落を訪れる id 4285-1390
- 4285 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4285-1391
- 4286 地域［丘陵］丘陵の食糧不足が続く（—） id 4286-1392
- 4286 地域［川辺］川辺で住宅街区が空き家になる（housing-vacated） id 4286-1393
- 4286 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4286-1394
- 4287〜4288 地域［川辺］川辺で住宅街区が再利用される〔まとめ：2件〕 ids 4287-1395, 4288-1396
- 4288 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4288-1397
- 4289 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4289-1398
- 4289 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4289-1399
- 4289 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4289-1400
- 4291 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4291-1401
- 4291 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4291-1402
- 4292 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4292-1403
- 4292 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4292-1404
- 4293 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4293-1405
- 4293 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4293-1406
- 4294 地域［入り江］入り江の食糧不足が続く（—） id 4294-1407
- 4294 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4294-1408
- 4294〜4295 地域［丘陵］丘陵で住宅街区が再利用される〔まとめ：2件〕 ids 4294-1409, 4295-1410
- 4296 地域［丘陵］丘陵へ住まいを移す人々（—） id 4296-1411
- 4296 地域［丘陵］丘陵が村と呼ばれるようになる（—） id 4296-1412
- 4296 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4296-1413
- 4296 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4296-1414
- 4297 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4297-1415
- 4297 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4297-1416
- 4297 地域［入り江］入り江で住宅街区が再利用される（housing-reused） id 4297-1417
- 4298 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4298-1418
- 4298 地域［丘陵］丘陵で住宅街区が再利用される（housing-reused） id 4298-1419
- 4299〜4300 地域［川辺］川辺で住宅街区が再利用される〔まとめ：2件〕 ids 4299-1420, 4300-1421
- 4301 文明〔自然〕丘の斜面が崩れる id 4301-1422
- 4301 地域［川辺］川辺で住宅街区が再利用される（housing-reused） id 4301-1423
- 4306 　〈食糧 food-3810〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　根拠：台帳 economy.districts.coverage>=0.9x5@4306
- 4308 地域［川辺］川辺の家屋が再利用される（building-reused） id 4308-1424
- 4312 文明〔継承〕寄り合いの制度が失われる id 4312-1425
- 4312 地域［入り江］入り江の家屋が再利用される（building-reused） id 4312-1426
- 4313 文明〔暮らし〕布の染め方が変わる id 4313-1427
- 4313 地域［丘陵］丘陵の家屋が再利用される（building-reused） id 4313-1428
- 4315 文明〔人々〕一部の家族が新天地へ旅立つ id 4315-1429
- 4316 地域［川辺］川辺の畑が再利用される（building-reused） id 4316-1430
- 4320 地域［入り江］入り江の畑が再利用される（building-reused） id 4320-1431
- 4324 地域［川辺］川辺の家屋が再利用される（building-reused） id 4324-1432
- 4326 地域［丘陵］丘陵の畑が再利用される（building-reused） id 4326-1433
- 4326 　〈食糧 food-3810〉解決（supply-stable）　対象：地区:川辺・地区:丘陵・地区:入り江　根拠：台帳 economy.districts.coverage>=0.9@4326、台帳 episode.food.recovering@4306
- 4328 地域［入り江］入り江の家屋が再利用される（building-reused） id 4328-1434
- 4330 文明〔継承〕共同の穀物庫が失われる id 4330-1435
- 4332 地域［川辺］川辺の集会所が再利用される（building-reused） id 4332-1436
- 4333 文明〔暮らし〕川の漁に新しい網が使われる id 4333-1437
- 4334 地域［丘陵］丘陵の家屋が再利用される（building-reused） id 4334-1438
- 4336 地域［入り江］入り江の集会所が再利用される（building-reused） id 4336-1439
- 4340 地域［川辺］川辺の穀物庫が再利用される（building-reused） id 4340-1440
- 4342 地域［丘陵］丘陵の集会所が再利用される（building-reused） id 4342-1441
- 4343 文明〔知恵〕職人たちが弟子を集める id 4343-1442
- 4344 地域［入り江］入り江の穀物庫が再利用される（building-reused） id 4344-1443
- 4346 文明〔知恵〕器を焼く窯が改良される id 4346-1444
- 4347 文明〔継承〕看病と衛生の知恵が失われる id 4347-1445
- 4348 地域［川辺］川辺の仕事場が再利用される（building-reused） id 4348-1446
- 4348 地域［川辺］川辺の寄り合いの空地が再び使われる（public-space-reused） id 4348-1447
- 4350 地域［丘陵］丘陵の穀物庫が再利用される（building-reused） id 4350-1448
- 4352 文明〔人々〕離れた集落同士の婚姻が増える id 4352-1449
- 4352 地域［入り江］入り江の仕事場が再利用される（building-reused） id 4352-1450
- 4356 地域［川辺］川辺の橋が再利用される（building-reused） id 4356-1451
- 4358 地域［丘陵］丘陵の仕事場が再利用される（building-reused） id 4358-1452
- 4360 文明〔人々〕遠方から旅人が訪れる id 4360-1453
- 4366 文明〔文化〕遠くの祈りの場所へ向かう人が現れる id 4366-1454
- 4390 文明〔制度〕共同作業の分担が記される id 4390-1455
- 4390 文明〔継承〕寄り合いの制度が根づく id 4390-1456
- 4391 文明〔文化〕墓地の場所をめぐり話し合う id 4391-1457
- 4393 文明〔文化〕新しい言い回しが広がる id 4393-1458
- 4424 文明〔交流〕物々交換の道が伸びる id 4424-1459
- 4441 文明〔災厄〕大きな火災が住まいを焼く id 4441-1460　← 引用：recovery-4441
- 4441 地域［川辺］川辺の家屋が損傷する（building-damaged） id 4441-1461　← 引用：recovery-4441
- 4441 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 4441-1462　← 引用：recovery-4441
- 4441 　〈災害の復旧 recovery-4441〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 4441-1460、記録 4441-1461、記録 4441-1462
- 4443 文明〔文化〕遠くの祈りの場所へ向かう人が現れる id 4443-1463
- 4444 地域［入り江］入り江の食糧不足が続く（—） id 4444-1464　← 引用：food-4444
- 4444 　〈食糧 food-4444〉始まり　対象：地区:入り江　根拠：記録 4444-1464
- 4445 文明〔選択〕蓄えを共同で分かち合う id 4445-1465　← 引用：food-4444
- 4445 文明〔継承〕共同の穀物庫が根づく id 4445-1466
- 4445 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 4445-1467　← 引用：recovery-4441
- 4445 　〈災害の復旧 recovery-4441〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 4445-1467、記録 4441-1462
- 4445 　〈食糧 food-4444〉対応の開始（decision:share-stores）　対象：地区:入り江　対応：decision:share-stores（4445-1465）　根拠：記録 4445-1465
- 4449 地域［入り江］入り江の食糧不足が続く（—） id 4449-1468
- 4453 地域［川辺］川辺の家屋が修繕される（building-repaired） id 4453-1469　← 引用：recovery-4441
- 4453 　〈災害の復旧 recovery-4441〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 4453-1469、記録 4441-1461
- 4454 　〈災害の復旧 recovery-4441〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 4453-1469、記録 4445-1467
- 4454 　〈食糧 food-4444〉見直し（supply-recovering）　対象：地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.coverage>=0.9x5@4454
- 4455 地域［川辺］川辺へ住まいを移す人々（—） id 4455-1470
- 4455 　〈食糧 food-4444〉見直し（supply-relapsed）　対象：地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.2.coverage<0.9@4455
- 4459 文明〔暮らし〕出産を助ける経験が語り継がれる id 4459-1471
- 4459 文明〔継承〕看病と衛生の知恵が根づく id 4459-1472
- 4462 地域［川辺］川辺の食糧不足が続く（—） id 4462-1473　← 引用：food-4444
- 4462 　〈食糧 food-4444〉見直し（shortage-spread）　対象：地区:川辺・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：記録 4462-1473
- 4464 地域［入り江］入り江へ住まいを移す人々（—） id 4464-1474
- 4475 地域［入り江］入り江の食糧不足が続く（—） id 4475-1475
- 4480 　〈食糧 food-4444〉見直し（supply-recovering）　対象：地区:川辺・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.coverage>=0.9x5@4480
- 4481 　〈食糧 food-4444〉見直し（supply-relapsed）　対象：地区:川辺・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.0.coverage<0.9@4481
- 4485 地域［入り江］入り江の食糧不足が続く（—） id 4485-1476
- 4492 　〈食糧 food-4444〉見直し（supply-recovering）　対象：地区:川辺・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.coverage>=0.9x5@4492
- 4493 　〈食糧 food-4444〉見直し（supply-relapsed）　対象：地区:川辺・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：台帳 economy.districts.0.coverage<0.9@4493
- 4496 地域［丘陵］丘陵の食糧不足が続く（—） id 4496-1477　← 引用：food-4444
- 4496 　〈食糧 food-4444〉見直し（shortage-spread）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：decision:share-stores（4445-1465）　根拠：記録 4496-1477

### エピソードの一覧（期間の終わりの時点）

| エピソード | 種類 | 対象 | 始まり | 出典の記録 | 段階（年:種類） | 期間の終わりの状態 |
|---|---|---|---|---|---|---|
| food-3810 | 食糧 | 地区:川辺・地区:丘陵・地区:入り江 | 3810 | 3810-1173 | 3810:始まり / 3811:見直し(shortage-spread) / 3812:見直し(shortage-spread) / 3930:見直し(supply-recovering) / 3933:見直し(supply-relapsed) / 3946:見直し(supply-recovering) / 3950:見直し(supply-relapsed) / 4018:見直し(supply-recovering) / 4020:見直し(supply-relapsed) / 4082:見直し(supply-recovering) / 4083:見直し(supply-relapsed) / 4120:見直し(supply-recovering) / 4121:見直し(supply-relapsed) / 4134:見直し(supply-recovering) / 4136:見直し(supply-relapsed) / 4202:見直し(supply-recovering) / 4203:見直し(supply-relapsed) / 4306:見直し(supply-recovering) / 4326:解決(supply-stable) | 解決（4326） |
| recovery-4441 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺） | 4441 | 4441-1460, 4441-1461, 4441-1462 | 4441:始まり / 4445:対応の開始(repair) / 4453:見直し(object-repaired) / 4454:解決(restored) | 解決（4454） |
| food-4444 | 食糧 | 地区:川辺・地区:丘陵・地区:入り江 | 4444 | 4444-1464 | 4444:始まり / 4445:対応の開始(decision:share-stores) / 4454:見直し(supply-recovering) / 4455:見直し(supply-relapsed) / 4462:見直し(shortage-spread) / 4480:見直し(supply-recovering) / 4481:見直し(supply-relapsed) / 4492:見直し(supply-recovering) / 4493:見直し(supply-relapsed) / 4496:見直し(shortage-spread) | 継続中 |

### 読み取りの確認（base、この期間）

- 不足の記録（「…の食糧不足が続く」）：24件。食糧のエピソードの始まり：1件、広がり（shortage-spread）：2件。
- 確認できた対応（response-started / changed）：4445 recovery-4441 repair；4445 food-4444 decision:share-stores（4445-1465）
- 対応の失敗：なし。断念：なし
- 移住の記録（「…へ住まいを移す人々」）：9件。建物・住宅の変化の記録：134件。
- 回復・解決：4202 food-3810 reassessed(supply-recovering)；4306 food-3810 reassessed(supply-recovering)；4326 food-3810 resolved(supply-stable)；4454 recovery-4441 resolved(restored)；4454 food-4444 reassessed(supply-recovering)；4480 food-4444 reassessed(supply-recovering)；4492 food-4444 reassessed(supply-recovering)
- 地域の記録 171件のうち、どのエピソードにも引用されないもの：164件（多い順：housing-vacated 32、housing-reused 32、housing-underused 29、食糧不足が続く 21、building-reused 19、building-abandoned 18、住まいを移す人々 9、public-space-overgrown 1）。
- 二つ以上のエピソードに引用された記録：なし

### 静かな年（4設定）

| 設定 | 文明の記録のない年 | 記録が一つもない年 | 文明の記録のない最長の連続 | 記録が一つもない最長の連続 | 文明の記録のない連続 ≥50年・≥100年 | 記録のない連続 ≥50年・≥100年 |
|---|---|---|---|---|---|---|
| base | 320／351 | 235／351 | 43（4162〜4204） | 30（4394〜4423） | 0・0 | 0・0 |
| H1 | 318／351 | 251／351 | 64（4361〜4424） | 64（4361〜4424） | 1・0 | 1・0 |
| W1 | 323／351 | 245／351 | 51（4299〜4349） | 42（4389〜4430） | 1・0 | 0・0 |
| H1W | 316／351 | 237／351 | 49（4325〜4373） | 39（4386〜4424） | 0・0 | 0・0 |

## temperate_forest-1（seed 6）1500〜1999年

### 年の順の一覧（base）

- 「地域［地区］」は地域の記録。「〈…〉」はエピソードの段階。「← 引用」はその記録を根拠に挙げたエピソード。

- 1500 文明〔選択〕新しい土地を探す id 1500-482
- 1500 地域［川辺］川辺に住宅街区が築かれる（housing-built） id 1500-483
- 1501 地域［川辺］川辺の家屋が使われなくなる（building-abandoned） id 1501-484
- 1501 地域［川辺］川辺で住宅街区の利用が減る（housing-underused） id 1501-485
- 1513 地域［川辺］川辺の家屋が再利用される（building-reused） id 1513-486
- 1521 地域［川辺］川辺の食糧不足が続く（—） id 1521-487
- 1521 地域［入り江］入り江へ住まいを移す人々（—） id 1521-488
- 1523 地域［丘陵］丘陵へ住まいを移す人々（—） id 1523-489
- 1530 地域［入り江］入り江の食糧不足が続く（—） id 1530-490
- 1530 地域［川辺］川辺へ住まいを移す人々（—） id 1530-491
- 1532 地域［丘陵］丘陵の食糧不足が続く（—） id 1532-492
- 1537 文明〔人々〕遠方から旅人が訪れる id 1537-493
- 1537 文明〔継承〕移住者との共生が根づく id 1537-494
- 1538 地域［入り江］入り江へ住まいを移す人々（—） id 1538-495
- 1539 地域［丘陵］丘陵の食糧不足が続く（—） id 1539-496
- 1541 地域［丘陵］丘陵の家屋が使われなくなる（building-abandoned） id 1541-497
- 1541 地域［丘陵］丘陵で住宅街区の利用が減る（housing-underused） id 1541-498
- 1545 文明〔人々〕一部の家族が新天地へ旅立つ id 1545-499
- 1547 文明〔人々〕離れた集落同士の婚姻が増える id 1547-500
- 1547 地域［入り江］入り江の食糧不足が続く（—） id 1547-501
- 1549 文明〔暮らし〕思いがけず豊作の年となる id 1549-502
- 1553 地域［丘陵］丘陵の食糧不足が続く（—） id 1553-503
- 1558 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1558
- 1560 地域［川辺］川辺に住宅街区が築かれる（housing-built） id 1560-504
- 1562 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.2.coverage<0.9@1562
- 1565 地域［丘陵］丘陵の家屋が再利用される（building-reused） id 1565-505
- 1575 地域［川辺］川辺の食糧不足が続く（—） id 1575-506
- 1575 地域［丘陵］丘陵へ住まいを移す人々（—） id 1575-507
- 1579 文明〔交流〕塩を運ぶ道が定まる id 1579-508
- 1581 文明〔暮らし〕川の漁に新しい網が使われる id 1581-509
- 1591 文明〔知恵〕数を記すしるしが使われ始める id 1591-510
- 1594 地域［川辺］川辺の食糧不足が続く（—） id 1594-511
- 1594 地域［丘陵］丘陵へ住まいを移す人々（—） id 1594-512
- 1595 地域［入り江］入り江へ住まいを移す人々（—） id 1595-513
- 1604 地域［川辺］川辺へ住まいを移す人々（—） id 1604-514
- 1609 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1609
- 1610 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.2.coverage<0.9@1610
- 1615 文明〔人々〕離れた集落同士の婚姻が増える id 1615-515
- 1616 文明〔継承〕寄り合いの制度が失われる id 1616-516
- 1617 地域［川辺］川辺の食糧不足が続く（—） id 1617-517
- 1617 地域［入り江］入り江の食糧不足が続く（—） id 1617-518
- 1617 地域［丘陵］丘陵へ住まいを移す人々（—） id 1617-519
- 1620 地域［川辺］川辺に住宅街区が築かれる（housing-built） id 1620-520
- 1622 地域［川辺］川辺へ住まいを移す人々（—） id 1622-521
- 1624 地域［丘陵］丘陵の食糧不足が続く（—） id 1624-522
- 1626 地域［川辺］川辺の食糧不足が続く（—） id 1626-523
- 1629 文明〔知恵〕川沿いに低い土手が築かれる id 1629-524
- 1632 文明〔文化〕川辺の歌が幾世代も歌い継がれる id 1632-525
- 1641 文明〔知恵〕器を焼く窯が改良される id 1641-526
- 1643 地域［川辺］川辺の食糧不足が続く（—） id 1643-527
- 1643 地域［入り江］入り江へ住まいを移す人々（—） id 1643-528
- 1648 文明〔社会〕集落を越えた話し合いが始まる id 1648-529
- 1648 文明〔継承〕寄り合いの制度が根づく id 1648-530
- 1655 文明〔交流〕古い交易路が途絶える id 1655-531
- 1656 地域［入り江］入り江の食糧不足が続く（—） id 1656-532
- 1659 文明〔疫病〕熱病が集落を巡る id 1659-533
- 1662 文明〔災厄〕大きな火災が住まいを焼く id 1662-534　← 引用：recovery-1662
- 1662 地域［川辺］川辺の家屋が損傷する（building-damaged） id 1662-535　← 引用：recovery-1662
- 1662 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 1662-536　← 引用：recovery-1662
- 1662 　〈災害の復旧 recovery-1662〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 1662-534、記録 1662-535、記録 1662-536
- 1663 文明〔暮らし〕病を見守る習わしが広まる id 1663-537
- 1664 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1664
- 1666 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 1666-538　← 引用：recovery-1662
- 1666 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1666
- 1666 　〈災害の復旧 recovery-1662〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1666-538、記録 1662-536
- 1667 地域［川辺］川辺へ住まいを移す人々（—） id 1667-539
- 1670 地域［川辺］川辺の家屋が修繕される（building-repaired） id 1670-540　← 引用：recovery-1662
- 1670 　〈災害の復旧 recovery-1662〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1670-540、記録 1662-535
- 1671 　〈災害の復旧 recovery-1662〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1670-540、記録 1666-538
- 1673 地域［入り江］入り江の食糧不足が続く（—） id 1673-541
- 1675 文明〔知恵〕数を記すしるしが使われ始める id 1675-542
- 1681 文明〔文化〕祖先を偲ぶ祭りが始まる id 1681-543
- 1684 地域［川辺］川辺の食糧不足が続く（—） id 1684-544
- 1693 文明〔知恵〕職人たちが弟子を集める id 1693-545
- 1695 文明〔自然〕森の姿が変わり始める id 1695-546
- 1697 地域［川辺］川辺の食糧不足が続く（—） id 1697-547
- 1705 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1705
- 1707 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1707
- 1708 文明〔暮らし〕川の漁に新しい網が使われる id 1708-548
- 1713 地域［入り江］入り江へ住まいを移す人々（—） id 1713-549
- 1719 文明〔人々〕一部の家族が新天地へ旅立つ id 1719-550
- 1720 地域［川辺］川辺へ住まいを移す人々（—） id 1720-551
- 1721 文明〔人々〕離れた集落同士の婚姻が増える id 1721-552
- 1725 地域［川辺］川辺と入り江が交易路を共同で維持する（—） id 1725-553　← 引用：trade-1725
- 1725 　〈交易 trade-1725〉始まり　対象：交易路:1　根拠：記録 1725-553
- 1726 文明〔継承〕移住者との共生が失われる id 1726-554
- 1726 　〈交易 trade-1725〉対応の開始（joint-upkeep）　対象：交易路:1　対応：joint-upkeep（1725-553）　根拠：記録 1725-553
- 1739 文明〔社会〕川の一部で漁を休む決まりができる id 1739-555
- 1743 文明〔交流〕渡し舟が定期的に出るようになる id 1743-556
- 1743 文明〔継承〕継続した交易網が根づく id 1743-557
- 1745 地域［川辺］川辺の食糧不足が続く（—） id 1745-558
- 1745 　〈交易 trade-1725〉解決（relation-stable）　対象：交易路:1　対応：joint-upkeep（1725-553）　根拠：台帳 economy.routes.traded-within-20@1745、台帳 episode.trade.trading@1725
- 1746 文明〔選択〕新しい土地を探す id 1746-559
- 1746 地域［川辺］川辺と入り江の共同管理が休止する（—） id 1746-560　← 引用：trade-1746
- 1746 　〈交易 trade-1746〉始まり　対象：交易路:1　根拠：記録 1746-560
- 1747 　〈交易 trade-1746〉見直し（trade-resumed）　対象：交易路:1　根拠：台帳 economy.routes.traded-since-1746@1747
- 1751 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1751
- 1752 文明〔継承〕水路と堤の管理が失われる id 1752-561
- 1752 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1752
- 1755 文明〔災厄〕大きな火災が住まいを焼く id 1755-562　← 引用：recovery-1755
- 1755 地域［川辺］川辺の家屋が損傷する（building-damaged） id 1755-563　← 引用：recovery-1755
- 1755 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 1755-564　← 引用：recovery-1755
- 1755 　〈災害の復旧 recovery-1755〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 1755-562、記録 1755-563、記録 1755-564
- 1758 文明〔暮らし〕布の染め方が変わる id 1758-565
- 1758 地域［入り江］入り江の家屋が再利用される（building-reused） id 1758-566
- 1759 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 1759-567　← 引用：recovery-1755
- 1759 　〈災害の復旧 recovery-1755〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1759-567、記録 1755-564
- 1764 地域［川辺］川辺の家屋が修繕される（building-repaired） id 1764-568　← 引用：recovery-1755
- 1764 　〈災害の復旧 recovery-1755〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1764-568、記録 1755-563
- 1765 　〈災害の復旧 recovery-1755〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1764-568、記録 1759-567
- 1767 　〈交易 trade-1746〉解決（relation-stable）　対象：交易路:1　根拠：台帳 economy.routes.traded-within-20@1767、台帳 episode.trade.trading@1747
- 1770 文明〔文化〕新しい言い回しが広がる id 1770-569
- 1773 地域［丘陵］丘陵の食糧不足が続く（—） id 1773-570
- 1773 地域［入り江］入り江の食糧不足が続く（—） id 1773-571
- 1775〜1775 地域［川辺］川辺へ住まいを移す人々〔まとめ：2件〕 ids 1775-572, 1775-573
- 1784 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1784
- 1785 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.0.coverage<0.9@1785
- 1795 文明〔社会〕集落を越えた話し合いが始まる id 1795-574
- 1795 地域［丘陵］丘陵の食糧不足が続く（—） id 1795-575
- 1795 地域［入り江］入り江の食糧不足が続く（—） id 1795-576
- 1805 文明〔人々〕一部の家族が新天地へ旅立つ id 1805-577
- 1808 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1808
- 1809 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.2.coverage<0.9@1809
- 1814 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1814
- 1815 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.0.coverage<0.9@1815
- 1819 地域［川辺］川辺の食糧不足が続く（—） id 1819-578
- 1831 文明〔災厄〕大きな火災が住まいを焼く id 1831-579　← 引用：recovery-1831
- 1831 地域［丘陵］丘陵の食糧不足が続く（—） id 1831-580
- 1831 地域［川辺］川辺の家屋が損傷する（building-damaged） id 1831-581　← 引用：recovery-1831
- 1831 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 1831-582　← 引用：recovery-1831
- 1831 　〈災害の復旧 recovery-1831〉始まり　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　根拠：記録 1831-579、記録 1831-581、記録 1831-582
- 1832 地域［川辺］川辺へ住まいを移す人々（—） id 1832-583
- 1835 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 1835-584　← 引用：recovery-1831
- 1835 　〈災害の復旧 recovery-1831〉対応の開始（repair）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）　対応：repair　根拠：記録 1835-584、記録 1831-582
- 1841 文明〔知恵〕川沿いに低い土手が築かれる id 1841-585
- 1841 文明〔継承〕水路と堤の管理が根づく id 1841-586
- 1849 文明〔自然〕大河が堤を越える id 1849-587　← 引用：recovery-1831
- 1849 地域［川辺］川辺と丘陵を結ぶ往来が途絶える（—） id 1849-588　← 引用：trade-1849
- 1849 地域［川辺］川辺と入り江を結ぶ往来が途絶える（—） id 1849-589　← 引用：trade-1849
- 1849 地域［川辺］川辺の畑が損傷する（building-damaged） id 1849-590　← 引用：recovery-1831
- 1849 地域［川辺］川辺で住宅街区が損傷する（housing-damaged） id 1849-591　← 引用：recovery-1831
- 1849 　〈災害の復旧 recovery-1831〉見直し（further-damage）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺）　対応：repair　根拠：記録 1849-587、記録 1849-590、記録 1849-591
- 1849 　〈交易 trade-1849〉始まり　対象：交易路:0・交易路:1　根拠：記録 1849-588、記録 1849-589
- 1852 　〈交易 trade-1849〉見直し（route-reopened）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.blocked=false@1852
- 1853 地域［川辺］川辺で住宅街区が修繕される（housing-repaired） id 1853-592　← 引用：recovery-1831
- 1853 　〈災害の復旧 recovery-1831〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺）　対応：repair　根拠：記録 1853-592、記録 1849-591
- 1856 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1856
- 1856 　〈交易 trade-1849〉見直し（trade-resumed）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.traded-since-1852@1856
- 1857 文明〔知恵〕職人たちが弟子を集める id 1857-593
- 1857 地域［川辺］川辺の家屋が修繕される（building-repaired） id 1857-594　← 引用：recovery-1831
- 1857 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1857
- 1857 　〈災害の復旧 recovery-1831〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺）　対応：repair　根拠：記録 1857-594、記録 1831-581
- 1869 地域［川辺］川辺の畑が修繕される（building-repaired） id 1869-595　← 引用：recovery-1831
- 1869 　〈災害の復旧 recovery-1831〉見直し（object-repaired）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺）　対応：repair　根拠：記録 1869-595、記録 1849-590
- 1870 　〈災害の復旧 recovery-1831〉解決（restored）　対象：building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺）　対応：repair　根拠：記録 1857-594、記録 1853-592、記録 1869-595
- 1871 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1871
- 1872 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1872
- 1874 文明〔知恵〕水を分けるための溝が掘られる id 1874-596
- 1876 　〈交易 trade-1849〉解決（relation-stable）　対象：交易路:0・交易路:1　根拠：台帳 economy.routes.traded-within-20@1876、台帳 episode.trade.trading@1856
- 1877 文明〔交流〕物々交換の道が伸びる id 1877-597
- 1881 文明〔継承〕記録の習慣が失われる id 1881-598
- 1891 文明〔継承〕看病と衛生の知恵が失われる id 1891-599
- 1896 地域［川辺］川辺へ住まいを移す人々（—） id 1896-600
- 1897 地域［入り江］入り江の食糧不足が続く（—） id 1897-601
- 1901 地域［丘陵］丘陵へ住まいを移す人々（—） id 1901-602
- 1907 文明〔社会〕集落を越えた話し合いが始まる id 1907-603
- 1907 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1907
- 1908 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1908
- 1912 文明〔知恵〕道具づくりに新しい工夫が生まれる id 1912-604
- 1913 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1913
- 1914 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.2.coverage<0.9@1914
- 1922 文明〔疫病〕熱病が集落を巡る id 1922-605
- 1922 地域［丘陵］丘陵へ住まいを移す人々（—） id 1922-606
- 1929 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1929
- 1931 文明〔文化〕墓地の場所をめぐり話し合う id 1931-607
- 1934 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.1.coverage<0.9@1934
- 1952 　〈食糧 food-295〉見直し（supply-recovering）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.coverage>=0.9x5@1952
- 1953 　〈食糧 food-295〉見直し（supply-relapsed）　対象：地区:川辺・地区:丘陵・地区:入り江　対応：trade-supplement（443-148）　根拠：台帳 economy.districts.0.coverage<0.9@1953
- 1955 地域［川辺］川辺の食糧不足が続く（—） id 1955-608
- 1956 文明〔選択〕新しい土地を探す id 1956-609
- 1960 文明〔暮らし〕川の漁に新しい網が使われる id 1960-610
- 1967 文明〔文化〕遠くの祈りの場所へ向かう人が現れる id 1967-611
- 1968 文明〔暮らし〕布の染め方が変わる id 1968-612
- 1969 文明〔知恵〕数を記すしるしが使われ始める id 1969-613
- 1969 文明〔継承〕記録の習慣が根づく id 1969-614
- 1969 地域［川辺］川辺へ住まいを移す人々（—） id 1969-615
- 1971 地域［入り江］入り江の食糧不足が続く（—） id 1971-616
- 1979 文明〔暮らし〕思いがけず豊作の年となる id 1979-617
- 1982 文明〔知恵〕道具づくりに新しい工夫が生まれる id 1982-618
- 1982 地域［丘陵］丘陵の食糧不足が続く（—） id 1982-619
- 1984 地域［入り江］入り江へ住まいを移す人々（—） id 1984-620
- 1994 地域［丘陵］丘陵の食糧不足が続く（—） id 1994-621
- 1994 地域［入り江］入り江の食糧不足が続く（—） id 1994-622

### エピソードの一覧（期間の終わりの時点）

| エピソード | 種類 | 対象 | 始まり | 出典の記録 | 段階（年:種類） | 期間の終わりの状態 |
|---|---|---|---|---|---|---|
| food-295 | 食糧 | 地区:川辺・地区:丘陵・地区:入り江 | 295 | 295-98 | 295:始まり / 296:対応の開始(relocation) / 301:見直し(supply-recovering) / 305:見直し(supply-relapsed) / 323:対応の変更(to-trade-supplement) / 326:見直し(supply-recovering) / 331:見直し(supply-relapsed) / 342:見直し(supply-recovering) / 343:見直し(supply-relapsed) / 351:見直し(shortage-spread) / 352:対応の変更(to-decision:share-stores) / 359:見直し(supply-recovering) / 361:見直し(supply-relapsed) / 366:見直し(supply-recovering) / 367:見直し(supply-relapsed) / 387:見直し(supply-recovering) / 389:見直し(supply-relapsed) / 406:見直し(supply-recovering) / 409:見直し(supply-relapsed) / 415:見直し(supply-recovering) / 416:見直し(supply-relapsed) / 423:見直し(supply-recovering) / 424:見直し(supply-relapsed) / 443:対応の変更(to-trade-supplement) / 447:見直し(supply-recovering) / 450:見直し(supply-relapsed) / 457:見直し(shortage-spread) / 529:見直し(supply-recovering) / 530:見直し(supply-relapsed) / 594:見直し(supply-recovering) / 596:見直し(supply-relapsed) / 608:見直し(supply-recovering) / 610:見直し(supply-relapsed) / 748:見直し(supply-recovering) / 752:見直し(supply-relapsed) / 890:見直し(supply-recovering) / 891:見直し(supply-relapsed) / 909:見直し(supply-recovering) / 910:見直し(supply-relapsed) / 932:見直し(supply-recovering) / 933:見直し(supply-relapsed) / 966:見直し(supply-recovering) / 970:見直し(supply-relapsed) / 978:見直し(supply-recovering) / 979:見直し(supply-relapsed) / 1025:見直し(supply-recovering) / 1026:見直し(supply-relapsed) / 1048:見直し(supply-recovering) / 1049:見直し(supply-relapsed) / 1135:見直し(supply-recovering) / 1136:見直し(supply-relapsed) / 1154:見直し(supply-recovering) / 1155:見直し(supply-relapsed) / 1167:見直し(supply-recovering) / 1170:見直し(supply-relapsed) / 1198:見直し(supply-recovering) / 1202:見直し(supply-relapsed) / 1304:見直し(supply-recovering) / 1306:見直し(supply-relapsed) / 1322:見直し(supply-recovering) / 1333:見直し(supply-relapsed) / 1350:見直し(supply-recovering) / 1351:見直し(supply-relapsed) / 1442:見直し(supply-recovering) / 1443:見直し(supply-relapsed) / 1461:見直し(supply-recovering) / 1462:見直し(supply-relapsed) / 1558:見直し(supply-recovering) / 1562:見直し(supply-relapsed) / 1609:見直し(supply-recovering) / 1610:見直し(supply-relapsed) / 1664:見直し(supply-recovering) / 1666:見直し(supply-relapsed) / 1705:見直し(supply-recovering) / 1707:見直し(supply-relapsed) / 1751:見直し(supply-recovering) / 1752:見直し(supply-relapsed) / 1784:見直し(supply-recovering) / 1785:見直し(supply-relapsed) / 1808:見直し(supply-recovering) / 1809:見直し(supply-relapsed) / 1814:見直し(supply-recovering) / 1815:見直し(supply-relapsed) / 1856:見直し(supply-recovering) / 1857:見直し(supply-relapsed) / 1871:見直し(supply-recovering) / 1872:見直し(supply-relapsed) / 1907:見直し(supply-recovering) / 1908:見直し(supply-relapsed) / 1913:見直し(supply-recovering) / 1914:見直し(supply-relapsed) / 1929:見直し(supply-recovering) / 1934:見直し(supply-relapsed) / 1952:見直し(supply-recovering) / 1953:見直し(supply-relapsed) | 継続中 |
| recovery-1662 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺） | 1662 | 1662-534, 1662-535, 1662-536 | 1662:始まり / 1666:対応の開始(repair) / 1670:見直し(object-repaired) / 1671:解決(restored) | 解決（1671） |
| trade-1725 | 交易 | 交易路:1 | 1725 | 1725-553 | 1725:始まり / 1726:対応の開始(joint-upkeep) / 1745:解決(relation-stable) | 解決（1745） |
| trade-1746 | 交易 | 交易路:1 | 1746 | 1746-560 | 1746:始まり / 1747:見直し(trade-resumed) / 1767:解決(relation-stable) | 解決（1767） |
| recovery-1755 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺） | 1755 | 1755-562, 1755-563, 1755-564 | 1755:始まり / 1759:対応の開始(repair) / 1764:見直し(object-repaired) / 1765:解決(restored) | 解決（1765） |
| recovery-1831 | 災害の復旧 | building:river-bank-0（川辺）・housing:river-residential-00001（川辺）・building:river-bank-1（川辺） | 1831 | 1831-579, 1831-581, 1831-582 | 1831:始まり / 1835:対応の開始(repair) / 1849:見直し(further-damage) / 1853:見直し(object-repaired) / 1857:見直し(object-repaired) / 1869:見直し(object-repaired) / 1870:解決(restored) | 解決（1870） |
| trade-1849 | 交易 | 交易路:0・交易路:1 | 1849 | 1849-588, 1849-589 | 1849:始まり / 1852:見直し(route-reopened) / 1856:見直し(trade-resumed) / 1876:解決(relation-stable) | 解決（1876） |

### 読み取りの確認（base、この期間）

- 不足の記録（「…の食糧不足が続く」）：30件。食糧のエピソードの始まり：0件、広がり（shortage-spread）：0件。
- 確認できた対応（response-started / changed）：1666 recovery-1662 repair；1726 trade-1725 joint-upkeep（1725-553）；1759 recovery-1755 repair；1835 recovery-1831 repair
- 対応の失敗：なし。断念：なし
- 移住の記録（「…へ住まいを移す人々」）：22件。建物・住宅の変化の記録：26件。
- 回復・解決：1558 food-295 reassessed(supply-recovering)；1609 food-295 reassessed(supply-recovering)；1664 food-295 reassessed(supply-recovering)；1705 food-295 reassessed(supply-recovering)；1751 food-295 reassessed(supply-recovering)；1784 food-295 reassessed(supply-recovering)；1808 food-295 reassessed(supply-recovering)；1814 food-295 reassessed(supply-recovering)；1856 food-295 reassessed(supply-recovering)；1871 food-295 reassessed(supply-recovering)；1907 food-295 reassessed(supply-recovering)；1913 food-295 reassessed(supply-recovering)；1929 food-295 reassessed(supply-recovering)；1952 food-295 reassessed(supply-recovering)；1671 recovery-1662 resolved(restored)；1745 trade-1725 resolved(relation-stable)；1767 trade-1746 resolved(relation-stable)；1765 recovery-1755 resolved(restored)；1870 recovery-1831 resolved(restored)；1876 trade-1849 resolved(relation-stable)
- 地域の記録 82件のうち、どのエピソードにも引用されないもの：62件（多い順：食糧不足が続く 30、住まいを移す人々 22、housing-built 3、building-reused 3、building-abandoned 2、housing-underused 2）。
- 二つ以上のエピソードに引用された記録：なし

### 静かな年（4設定）

| 設定 | 文明の記録のない年 | 記録が一つもない年 | 文明の記録のない最長の連続 | 記録が一つもない最長の連続 | 文明の記録のない連続 ≥50年・≥100年 | 記録のない連続 ≥50年・≥100年 |
|---|---|---|---|---|---|---|
| base | 446／500 | 397／500 | 36（1501〜1536） | 23（1932〜1954） | 0・0 | 0・0 |
| H1 | 455／500 | 409／500 | 46（1694〜1739） | 25（1694〜1718） | 0・0 | 0・0 |
| W1 | 457／500 | 413／500 | 57（1739〜1795） | 22（1674〜1695） | 2・0 | 0・0 |
| H1W | 457／500 | 413／500 | 57（1739〜1795） | 22（1674〜1695） | 2・0 | 0・0 |

