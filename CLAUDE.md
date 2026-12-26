<rules when="modifying code or behavior in this repo" id="doc_sync">
# ドキュメント更新判断（コード変更時に毎回、2026-07-21）

- 変更を完了する前に、ドキュメント更新の要否を必ず判断し、必要なら**同一ターン内**で更新する:
  - 本リポジトリ内 — `README.md`（公開 API・コンポーネントの説明）、`CHANGELOG.md`（ユーザ可視の変更）。上流由来コードの取り込み・改変をした場合は `PROVENANCE.md` に記録。
  - pi-studio 側 — pi-web-ui は pi-studio のチャット UI 実体。ユーザ可視の挙動（MessageEditor / MessageList / AgentInterface、添付・補完・コピー・thinking セレクタ等）を変えた場合は `../pi-studio/docs/manual/en/chat.md`・`sessions.md` 等の該当ページ＋ `ja/` の同名ファイル（内容同期必須）に反映する。更新ルール詳細は `../pi-studio/docs/dev/contributing.md` の「Documentation update rules」を参照。
- 更新不要と判断した場合も、その判断根拠を応答に一言残す（無言スキップ禁止）。
</rules>
