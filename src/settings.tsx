import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Settings: language (zh/en) + preset themes, persisted in localStorage.
// One small context shared by every component; Timeline also reads the theme
// so the D3 canvas repaints structural colors on theme switch.
// ---------------------------------------------------------------------------

export type Lang = 'zh' | 'en';

const LANG_KEY = 'gtv_lang';
const THEME_KEY = 'gtv_theme';
const STALE_KEY = 'gtv_show_stale';
const HIDE_REMOTES_KEY = 'gtv_hide_remotes';
const INACTIVE_DAYS_KEY = 'gtv_inactive_days';
const AUTOFETCH_KEY = 'gtv_autofetch';

const en: Record<string, string> = {
  openRepo: 'Open Repository',
  repoOpenFailed: 'Failed to open repository',
  worktreeGone: 'Current worktree was deleted — switched to the main worktree',
  repoGone: 'Repository directory was deleted — tab closed',
  retry: 'Retry',
  loading: 'Loading...',
  commitCount: '{n} commits',
  wtCleanTip: 'Worktree clean',
  wtDirtyTip: 'Uncommitted changes: {modified} modified, {untracked} untracked',
  wtMergeTip: 'Merge / cherry-pick / revert in progress',
  branchCountTip: 'Full history reachable from this branch (not limited to the loaded window)',
  compress: 'Compress',
  compressTip: 'Fold runs of non-key commits; expand at +N',
  mergeLinks: 'Merge links',
  mergeLinksTip: 'Curves showing where merges came from',
  flowAnim: 'Flow direction',
  flowAnimTip: 'Ticks drifting along the connectors from parent to child (off = fully static graph)',
  labels: 'Branch labels',
  labelsTip: 'Show branch and tag names on commits',
  annotations: 'Fork/merge labels',
  annotationsTip: 'Annotate where branches fork and merge (hover works too)',
  copies: 'Copies',
  copiesLoading: 'Copies…',
  copiesTip: 'Mark commits duplicated by cherry-pick or rebase',
  fit: 'Fit',
  fitTip: 'Fit whole graph into view',
  headHome: 'HEAD',
  headHomeTip: 'Snap the view back to HEAD (H) — the Age of Empires "go home" key',
  filterRefs: 'Filter branches/tags...',
  filterShort: 'Filter ( / )',
  filterTip: 'Filter lanes (press /)',
  copyName: 'Copy name',
  copied: 'Copied {name}',
  copyRefFailed: 'Copy failed',
  locatePlaceholder: 'Search commits / branches / hash…',
  locateNoResults: 'No match',
  locateSearching: 'Searching full history…',
  locateHitsCapped: '{n}+ matches in full history',
  locateHint: '↑↓ / hover / click to preview · double-click or Enter to locate',
  tags: 'Tags',
  tagsTip: 'Show/hide tag chips (e.g. version tags)',
  chipHint: 'click or drag to toggle · right-click copies',
  lanesOnCanvas: '{n} lanes shown',
  remotes: 'Remote branches',
  remotesTip: 'Show branches that exist only on the remote (origin/*)',
  dateAll: 'All time',
  dateWeek: 'Last week',
  dateMonth: 'This month',
  date3m: 'Last 3 months',
  dateYear: 'Last year',
  dateCustom: 'Custom',
  dateFrom: 'From',
  dateTo: 'To',
  onlyThis: 'Only this ref',
  pin: 'Star this branch',
  unpin: 'Unstar',
  starDotTip: '{name} — starred. Click for the starred view',
  starMoreTip: '{n} more starred lanes',
  modeGroup: 'Lane view',
  modeActive: 'Active',
  modeActiveTip: 'Keep only the {n} most recently active lanes (display-only, instant)',
  modeStarred: '★ Starred',
  modeStarredTip: 'Keep only starred lanes (display-only, instant)',
  modeAll: 'All',
  modeAllTip: 'Show every lane, clear manual folds and restore the full lane set',
  modeAuthor: 'Author',
  modeAuthorTip: 'Keep only the lanes carrying commits by the selected authors (display-only, instant). Click to pick authors',
  authorMenuTitle: 'Filter lanes by commit author',
  authorSearch: 'Filter authors…',
  authorSearchTip: 'Filter authors by name or email',
  authorNoMatch: 'No author matches the filter',
  authorCounts: '{commits} commits · {lanes} lanes',
  authorRowTip: 'Tick to keep the lanes carrying this author\'s commits',
  authorRemove: 'Remove {name} from the author filter',
  authorMenuHint: 'Tick one or more authors — the canvas follows at once · Esc closes',
  authorScopeNote: 'Counts cover the current time range',
  authorCountsAll: 'All time: {commits} commits · {lanes} lanes',
  authorNoLanesInRange: 'No commits by the selected authors in the current time range',
  authorNoLanes: 'No lanes to show for the selected authors',
  filterByAuthor: 'Only lanes by {name}',
  lanesTrigger: 'lanes',
  modeDiag: 'Mode excl. {n} lanes',
  laneEmptyTip: 'No commits in the loaded window or date range — right-click the lane → View from this branch to load its history',
  olderAtEdge: 'Older history is hidden by the date range — widen the time scope to show it',
  lanesTriggerTip: 'Open the lane manager ( / )',
  sectionStarred: 'Starred ({n})',
  sectionBranches: 'Branches ({n})',
  foldLane: 'Fold this lane',
  runCommits: '{n} commits',
  runExpand: 'Expand on canvas',
  runExpandTip: 'Scatter the commits onto the graph (they are time-crowded)',
  hiddenMergeTip: 'Merged from {name} — the source lane is hidden by the current view',
  hiddenLanes: 'Folded ({n})',
  noRefsMatch: 'No refs match the filter',
  close: 'Close',
  closeTab: 'Close tab',
  switchWorktree: 'Switch worktree member',
  checkedOutIn: 'Checked out in worktree {name}',
  mainWorktree: 'Main worktree',
  linkedWorktree: 'Linked worktree',
  worktrees: 'Worktrees',
  jumpToHead: 'Jump to HEAD',
  cancel: 'Cancel',
  panelFooter: 'Click a row to include/exclude it from the LOADED set (heavy, for big repos). Star rows you return to; folded/archived/dormant rows toggle lane visibility.',
  welcomeTitle: 'Welcome to Git Timeline Viewer',
  welcomeSubtitle: 'Click "Open Repository" to select a Git repository',
  welcomeHint: 'Only reads data - no modifications will be made',
  welcomeDropHint: 'Or drop a repository folder anywhere in the window',
  dropToOpen: 'Release to open repository',
  focusLane: 'Focus this lane',
  unfocusLane: 'Unfocus lane',
  expandAll: 'Expand all commits',
  viewFromBranch: 'View from this branch',
  relatedOnly: 'Only related branches',
  edgeTip: 'Click: highlight endpoints\nCtrl+Click: go to parent\nShift+Click: go to child',
  details: 'Commit Details',
  hash: 'Hash:',
  author: 'Author:',
  email: 'Email:',
  date: 'Date:',
  branches: 'Branches:',
  message: 'Message:',
  changedFiles: 'Changed Files ({n})',
  loadingDiff: 'Loading diff…',
  agoSeconds: '{n} seconds ago',
  agoMinutes: '{n} minutes ago',
  agoHours: '{n} hours ago',
  agoDays: '{n} days ago',
  agoMonths: '{n} months ago',
  agoYears: '{n} years ago',
  settings: 'Settings',
  viewOptions: 'View',
  terminal: 'Terminal',
  terminalTip: 'Toggle integrated terminal (Ctrl+`)',
  terminalHostTip: 'Open this repository in a VS Code terminal',
  terminalRestart: 'Restart',
  terminalRestartTip: 'Restart the shell in the currently open repository',
  terminalExited: 'Shell session ended',
  language: 'Language',
  theme: 'Theme',
  help: 'Help',
  helpTip: 'Quick start + canvas legend',
  about: 'About',
  version: 'Version',
  aboutAuthor: 'Author',
  viewSource: 'Source on GitHub',
  themeMidnight: 'Midnight',
  themeNord: 'Nord',
  themeDracula: 'Dracula',
  themeSolarized: 'Solarized Dark',
  themeGithubLight: 'GitHub Light',
  themeTokyoNight: 'Tokyo Night',
  themeCatppuccinMocha: 'Catppuccin Mocha',
  themeGruvboxDark: 'Gruvbox Dark',
  themeSolarizedLight: 'Solarized Light',
  themeCatppuccinLatte: 'Catppuccin Latte',
  themeTokyoNightLight: 'Tokyo Night Light',
  themeEyeCareGreen: 'Eye-care Green',
  themeSepia: 'Sepia Paper',
  themeEverforest: 'Everforest',
  themeOcean: 'Ocean Blue',
  themeKanagawa: 'Kanagawa',
  themeRosePine: 'Rosé Pine',
  themeNightOwl: 'Night Owl',
  themeAyuMirage: 'Ayu Mirage',
  themeVesper: 'Vesper',
  themeFlexokiDark: 'Flexoki Dark',
  themeFlexokiLight: 'Flexoki Light',
  reportIssue: 'Report Issue',
  issueContextNote: 'Please review the context below before sending — logs may contain local file paths or other private information. Feel free to edit or delete anything sensitive, then copy.',
  copyContext: 'Copy',
  copyAndReport: 'Copy & Open Issue Page',
  copiedTip: 'Context copied to clipboard — opening the issue page, paste there directly.',
  copyFailed: 'Copy failed — select the text and copy manually.',
  showStale: 'Show stale branches',
  themeGroupDark: 'Dark',
  themeGroupLight: 'Light',
  showStaleTip: 'Process and show branches whose tip lies outside the loaded history window. Turn off to reduce work on huge repos.',
  autoFetch: 'Auto-fetch active tab',
  autoFetchTip: 'Fetch the active tab\'s remotes every 60s in the background (writes refs/remotes and objects only)',
  collapseInactive: 'Collapse inactive lanes',
  collapseInactiveTip: 'Lanes with no activity for this long collapse out of the graph into sediment rows: merged ones under "Archived", never-merged ones under "Dormant". Base branches like main/dev/uat and ancestors of active lanes always stay.',
  inactiveOff: 'Off',
  daysUnit: '{n}d',
  archivedLanes: 'Archived ({n})',
  dormantLanes: 'Dormant ({n})',
  expandGroup: 'Expand',
  collapseGroup: 'Collapse',
  collapsedTip: '{n} commits folded — click to expand',
  collapseAll: 'Collapse all',
  loadingOlder: 'Loading older history…',
  rendering: 'Rendering…',
  renderingTip: 'Large scene — redrawing the graph',
  checkoutThisBranch: 'Check out this branch',
  confirmCheckoutTitle: 'Switch branch?',
  // Three-state body copy (final review L1): "0 modified, N untracked"
  // reads badly for untracked-only users, and for them the carry note is
  // the wrong promise -- untracked files are NOT carried, they simply stay
  // untracked. Only the untracked-only key needs to say where files go.
  confirmCheckoutBodyBoth: '{modified} modified, {untracked} untracked files',
  confirmCheckoutBodyModified: '{modified} modified files',
  confirmCheckoutBodyUntracked: '{untracked} untracked files stay as they are (still untracked); the switch fails only if the target branch tracks a file at the same path',
  carryNote: 'Compatible uncommitted changes will be carried over; the switch fails cleanly if they conflict with the target.',
  terminalNote: 'This rewrites worktree files, including under your open terminal.',
  switchedTo: 'Switched to {branch}',
  mergeInProgress: 'A merge, cherry-pick, or revert is in progress',
  compareWithHead: 'Compare with HEAD',
  compareBase: 'Base',
  compareTarget: 'Target',
  currentBranchTip: 'Current branch',
  nodeCompareTip: 'Ctrl+click another commit to compare',
  fetch: 'Fetch',
  fetchTip: 'Fetch this repo\'s remotes now and refresh the view (writes refs/remotes and objects only)',
  fetching: 'Fetching…',
  fetchDone: 'Fetched — view is up to date',
  fetchFailed: 'Fetch failed: {summary}',
  expandViewTip: 'Read file changes in the full-width split view',
  collapseViewTip: 'Back to the graph',
  selectFileHint: 'Select a file on the left to read its changes',
  fileModeToggle: 'File list layout',
  fileModeFlat: 'Flat list',
  fileModeTree: 'Tree view',
  diffNumsTip: 'Toggle line numbers',
  diffUnifiedTip: 'Unified view (single column)',
  diffSplitTip: 'Side-by-side view',
};

const zh: Record<string, string> = {
  openRepo: '打开仓库',
  repoOpenFailed: '打开仓库失败',
  worktreeGone: '当前 worktree 已被删除，已切换到主工作区',
  repoGone: '仓库目录已被删除，标签页已关闭',
  retry: '重试',
  loading: '加载中…',
  commitCount: '{n} 个提交',
  wtCleanTip: '工作区干净',
  wtDirtyTip: '未提交更改:{modified} 已修改,{untracked} 未跟踪',
  wtMergeTip: '合并 / 拣选 / 回退进行中',
  branchCountTip: '当前分支可达的完整提交历史（不受加载窗口限制）',
  compress: '压缩提交',
  compressTip: '折叠连续的非关键提交,点 +N 展开',
  mergeLinks: '合并连线',
  mergeLinksTip: '用连线标出合并的来源分支',
  flowAnim: '流向动画',
  flowAnimTip: '连线上缓缓流向子提交的短线(关闭后画布完全静态)',
  labels: '分支标签',
  labelsTip: '在提交节点上显示分支与 tag 名',
  annotations: '分叉/合入标注',
  annotationsTip: '在图上标注分支从哪里分出、合入哪里(悬停节点也可看)',
  copies: '副本',
  copiesLoading: '副本…',
  copiesTip: '标记 cherry-pick / rebase 复制的提交',
  fit: '适配',
  fitTip: '将整个图形缩放到视野内',
  headHome: 'HEAD',
  headHomeTip: '镜头回到 HEAD（H）——帝国时代的回家键',
  filterRefs: '筛选分支/标签…',
  filterShort: '过滤 ( / )',
  filterTip: '过滤泳道（按 / 键）',
  copyName: '复制名称',
  copied: '已复制 {name}',
  copyRefFailed: '复制失败',
  locatePlaceholder: '搜索提交 / 分支 / hash…',
  locateNoResults: '无匹配',
  locateSearching: '正在搜索全部历史…',
  locateHitsCapped: '全历史命中 {n}+ 条',
  locateHint: '↑↓ / 悬停 / 单击 预览 · 双击或 Enter 定位',
  tags: '标签',
  tagsTip: '显示/隐藏标签 chip（如版本号标签）',
  chipHint: '点击或拖动切换 · 右键复制',
  lanesOnCanvas: '显示 {n} 条泳道',
  remotes: '远程分支',
  remotesTip: '显示只有远端(origin)才有的分支',
  dateAll: '全部',
  dateWeek: '本周',
  dateMonth: '本月',
  date3m: '近3月',
  dateYear: '近1年',
  dateCustom: '自定义',
  dateFrom: '起',
  dateTo: '止',
  onlyThis: '只看此引用',
  pin: '收藏此分支',
  unpin: '取消收藏',
  starDotTip: '{name} — 已收藏，点击进入收藏视图',
  starMoreTip: '还有 {n} 条收藏',
  modeGroup: '泳道视图',
  modeActive: '活跃',
  modeActiveTip: '只保留最近最活跃的 {n} 条泳道（纯显示层，即时生效）',
  modeStarred: '★ 收藏',
  modeStarredTip: '只保留收藏的泳道（纯显示层，即时生效）',
  modeAll: '全部',
  modeAllTip: '显示全部泳道，清除手动收起并恢复完整泳道集',
  modeAuthor: '作者',
  modeAuthorTip: '只保留所选作者有提交的泳道（纯显示层，即时生效）。点击选择作者',
  authorMenuTitle: '按提交作者筛选泳道',
  authorSearch: '筛选作者…',
  authorSearchTip: '按姓名或邮箱筛选作者',
  authorNoMatch: '没有符合条件的作者',
  authorCounts: '{commits} 个提交 · {lanes} 条泳道',
  authorRowTip: '勾选即保留有此作者提交的泳道',
  authorRemove: '从作者筛选中移除 {name}',
  authorMenuHint: '勾选一位或多位作者，画布即时跟随 · Esc 关闭',
  authorScopeNote: '统计仅限当前时间范围',
  authorCountsAll: '全部历史：{commits} 个提交 · {lanes} 条泳道',
  authorNoLanesInRange: '所选作者在当前时间范围内没有提交',
  authorNoLanes: '所选作者没有可显示的泳道',
  filterByAuthor: '只看 {name} 的分支',
  lanesTrigger: '条泳道',
  modeDiag: '模式排除 {n} 条',
  laneEmptyTip: '提交不在当前加载窗口/时间范围内 — 右键泳道 → 以这个分支的视角查看即可载入',
  olderAtEdge: '更早的历史被时间范围过滤隐藏 — 放宽时间范围即可显示',
  lanesTriggerTip: '打开泳道管理器 ( / )',
  sectionStarred: '已收藏 ({n})',
  sectionBranches: '分支 ({n})',
  foldLane: '收起此泳道',
  runCommits: '{n} 个提交',
  runExpand: '展开到画布',
  runExpandTip: '把这些提交铺到图上（它们在时间上非常密集）',
  hiddenMergeTip: '自 {name} 合并而来 —— 来源泳道已被当前视图隐藏',
  hiddenLanes: '已收起 ({n})',
  noRefsMatch: '没有符合筛选的引用',
  close: '关闭',
  closeTab: '关闭标签页',
  switchWorktree: '切换 worktree 成员',
  checkedOutIn: '已检出到 worktree {name}',
  mainWorktree: '主工作树',
  linkedWorktree: '链接工作树',
  worktrees: '工作树',
  jumpToHead: '跳转到 HEAD',
  cancel: '取消',
  panelFooter: '单击行 = 从加载集中包含/排除（较重，超大仓库用）；★ 收藏常看的分支；已收起/归并/休眠行控制泳道可见性。',
  welcomeTitle: '欢迎使用 Git Timeline Viewer',
  welcomeSubtitle: '点击"打开仓库"选择一个 Git 仓库',
  welcomeHint: '只读取数据，不会做任何修改',
  welcomeDropHint: '也可以将仓库文件夹拖到窗口任意位置打开',
  dropToOpen: '松开鼠标以打开仓库',
  focusLane: '聚焦此泳道',
  unfocusLane: '取消聚焦',
  expandAll: '展开全部提交',
  viewFromBranch: '从此分支查看',
  relatedOnly: '只显示相关分支',
  edgeTip: '单击：高亮两端节点\nCtrl+单击：跳到父节点\nShift+单击：跳到子节点',
  details: '提交详情',
  hash: '哈希：',
  author: '作者：',
  email: '邮箱：',
  date: '日期：',
  branches: '分支：',
  message: '提交信息：',
  changedFiles: '变更文件 ({n})',
  loadingDiff: '正在加载差异…',
  agoSeconds: '{n} 秒前',
  agoMinutes: '{n} 分钟前',
  agoHours: '{n} 小时前',
  agoDays: '{n} 天前',
  agoMonths: '{n} 个月前',
  agoYears: '{n} 年前',
  settings: '设置',
  viewOptions: '视图',
  terminal: '终端',
  terminalTip: '打开/关闭集成终端 (Ctrl+`)',
  terminalHostTip: '在 VS Code 终端中打开此仓库',
  terminalRestart: '重启',
  terminalRestartTip: '在当前打开的仓库重启 shell',
  terminalExited: 'Shell 会话已结束',
  language: '语言',
  theme: '主题',
  help: '帮助',
  helpTip: '快速上手 + 图例',
  about: '关于',
  version: '版本',
  aboutAuthor: '作者',
  viewSource: 'GitHub 源码',
  themeMidnight: '午夜蓝',
  themeNord: 'Nord',
  themeDracula: 'Dracula',
  themeSolarized: 'Solarized 暗色',
  themeGithubLight: 'GitHub 浅色',
  themeTokyoNight: 'Tokyo Night 暗色',
  themeCatppuccinMocha: 'Catppuccin 摩卡',
  themeGruvboxDark: 'Gruvbox 暗色',
  themeSolarizedLight: 'Solarized 浅色',
  themeCatppuccinLatte: 'Catppuccin 拿铁',
  themeTokyoNightLight: 'Tokyo Night 浅色',
  themeEyeCareGreen: '豆沙绿',
  themeSepia: '羊皮纸',
  themeEverforest: 'Everforest 墨绿',
  themeOcean: '深海蓝',
  themeKanagawa: '神川墨',
  themeRosePine: '玫瑰松',
  themeNightOwl: '夜枭',
  themeAyuMirage: 'Ayu 蜃景',
  themeVesper: '暮星',
  themeFlexokiDark: 'Flexoki 暗色',
  themeFlexokiLight: 'Flexoki 浅色',
  reportIssue: '反馈问题',
  issueContextNote: '提交前请先检查下方将要收集的上下文——日志中可能包含本地文件路径等隐私信息，可先删改敏感内容再复制。',
  copyContext: '复制',
  copyAndReport: '复制并打开 issue 页面',
  copiedTip: '上下文已复制到剪贴板，即将打开 issue 创建页面，可直接粘贴快速完成提交',
  copyFailed: '复制失败，请手动全选复制',
  showStale: '显示窗口外分支',
  themeGroupDark: '暗色',
  themeGroupLight: '亮色',
  showStaleTip: '处理并显示 tip 在已加载历史窗口之外的分支。超大仓库可关闭以减少加载量。',
  autoFetch: '自动获取活动标签页',
  autoFetchTip: '每 60 秒在后台获取活动标签页的远端更新（仅写入 refs/remotes 与 objects）',
  collapseInactive: '收拢不活跃泳道',
  collapseInactiveTip: '超过该时长无活动的泳道默认收拢出画布，沉入痕迹行：已合并的进「已归档」，未合并的进「休眠」。main/dev/uat 等基座分支和活跃分支的祖先泳道始终保留。',
  inactiveOff: '不收拢',
  daysUnit: '{n} 天',
  archivedLanes: '已归档 ({n})',
  dormantLanes: '休眠 ({n})',
  expandGroup: '展开',
  collapseGroup: '收拢',
  collapsedTip: '折叠了 {n} 个提交 — 点击展开',
  collapseAll: '全部折叠',
  loadingOlder: '正在加载更早的历史…',
  rendering: '渲染中…',
  renderingTip: '提交较多,正在重绘图形',
  checkoutThisBranch: '切换到此分支',
  confirmCheckoutTitle: '切换分支？',
  confirmCheckoutBodyBoth: '{modified} 处已修改、{untracked} 个未跟踪文件',
  confirmCheckoutBodyModified: '{modified} 处已修改',
  confirmCheckoutBodyUntracked: '{untracked} 个未跟踪文件将原样保留（仍为未跟踪）；仅当目标分支跟踪同路径文件时切换失败',
  carryNote: '兼容的未提交变更将随行携带；与目标冲突时切换会干净失败。',
  terminalNote: '切换会重写工作区文件（含你开着的终端下的文件）。',
  switchedTo: '已切换到 {branch}',
  mergeInProgress: '合并/拣选/还原进行中',
  compareWithHead: '与 HEAD 对比',
  compareBase: '基准',
  compareTarget: '目标',
  currentBranchTip: '当前分支',
  nodeCompareTip: 'Ctrl+点击另一提交进行对比',
  fetch: '获取',
  fetchTip: '立即获取此仓库的远端更新并刷新视图（仅写入 refs/remotes 与 objects）',
  fetching: '正在获取…',
  fetchDone: '已获取，视图已是最新',
  fetchFailed: '获取失败：{summary}',
  expandViewTip: '在全宽分栏视图中阅读文件变更',
  collapseViewTip: '返回分支图',
  selectFileHint: '在左侧选择文件以查看变更内容',
  fileModeToggle: '文件列表排布方式',
  fileModeFlat: '平铺列表',
  fileModeTree: '树状展开',
  diffNumsTip: '显示/隐藏行号',
  diffUnifiedTip: '单栏显示',
  diffSplitTip: '左右对比显示',
};

const DICTS: Record<Lang, Record<string, string>> = { en, zh };

// ---------------------------------------------------------------------------
// Themes. Each theme is a flat map of CSS custom properties applied to :root;
// App.css consumes them via var(--x). --bg-canvas-rgb / --link-rgb feed the
// rgba() usages (frosted rail, active toggles).
// ---------------------------------------------------------------------------

export interface ThemeDef {
  id: string;
  nameKey: string;
  /** True for dark-base palettes — drives the settings dialog grouping. */
  dark: boolean;
  vars: Record<string, string>;
}

export const THEMES: ThemeDef[] = [
  {
    id: 'midnight',
      dark: true,
    nameKey: 'themeMidnight',
    vars: {
      '--bg': '#1a1a2e', '--bg-header': '#16213e', '--bg-panel': '#16213e',
      '--bg-input': '#101c33', '--bg-canvas': '#1a1a2e',
      '--bg-canvas-rgb': '26, 26, 46', '--bg-tooltip': 'rgba(22, 33, 62, 0.95)',
      '--border': '#0f3460', '--text': '#e0e0e0', '--text-dim': '#888888',
      '--text-faint': '#666666', '--accent': '#e94560', '--accent-hover': '#d13650',
      '--link': '#4A90D9', '--link-rgb': '74, 144, 217',
      '--ruler-line': '#2c2c3e', '--tick-line': '#555555',
      '--compare-ring': '#b388ff',
      '--accent-rgb': '233, 69, 96', '--head-lane-rgb': '63, 185, 80',
      '--success': '#3fb950', '--danger': '#f85149', '--warning': '#d29922',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#7ee787', '--diff-add-bg': 'rgba(46, 160, 67, 0.18)',
      '--diff-del-fg': '#ff7b72', '--diff-del-bg': 'rgba(248, 81, 73, 0.15)',
      '--diff-hunk-fg': '#79c0ff',
      '--tag-pill': '#b388ff',
      '--edge-hot': '#FFD166', '--edge-flow': '#FFF3C4',
      '--patch-rebase': '#26C6DA', '--patch-cherry': '#FFA726',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#4A90D9',
    },
  },
  {
    id: 'nord',
      dark: true,
    nameKey: 'themeNord',
    vars: {
      '--bg': '#2e3440', '--bg-header': '#3b4252', '--bg-panel': '#3b4252',
      '--bg-input': '#434c5e', '--bg-canvas': '#2e3440',
      '--bg-canvas-rgb': '46, 52, 64', '--bg-tooltip': 'rgba(46, 52, 64, 0.95)',
      '--border': '#4c566a', '--text': '#eceff4', '--text-dim': '#8b95a5',
      '--text-faint': '#66707f', '--accent': '#bf616a', '--accent-hover': '#a94e57',
      '--link': '#88c0d0', '--link-rgb': '136, 192, 208',
      '--ruler-line': '#434c5e', '--tick-line': '#4c566a',
      '--compare-ring': '#b48ead',
      '--accent-rgb': '191, 97, 106', '--head-lane-rgb': '163, 190, 140',
      '--success': '#a3be8c', '--danger': '#bf616a', '--warning': '#ebcb8b',
      '--on-link': '#2e3440',
      '--diff-add-fg': '#a3be8c', '--diff-add-bg': 'rgba(163, 190, 140, 0.15)',
      '--diff-del-fg': '#bf616a', '--diff-del-bg': 'rgba(191, 97, 106, 0.15)',
      '--diff-hunk-fg': '#88c0d0',
      '--tag-pill': '#b48ead',
      '--edge-hot': '#ebcb8b', '--edge-flow': '#eceff4',
      '--patch-rebase': '#88c0d0', '--patch-cherry': '#d08770',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#88c0d0',
    },
  },
  {
    id: 'dracula',
      dark: true,
    nameKey: 'themeDracula',
    vars: {
      '--bg': '#282a36', '--bg-header': '#343746', '--bg-panel': '#343746',
      '--bg-input': '#44475a', '--bg-canvas': '#282a36',
      '--bg-canvas-rgb': '40, 42, 54', '--bg-tooltip': 'rgba(40, 42, 54, 0.95)',
      '--border': '#44475a', '--text': '#f8f8f2', '--text-dim': '#8d93a8',
      '--text-faint': '#6272a4', '--accent': '#ff5555', '--accent-hover': '#e04848',
      '--link': '#8be9fd', '--link-rgb': '139, 233, 253',
      '--ruler-line': '#44475a', '--tick-line': '#44475a',
      '--compare-ring': '#bd93f9',
      '--accent-rgb': '255, 85, 85', '--head-lane-rgb': '80, 250, 123',
      '--success': '#50fa7b', '--danger': '#ff5555', '--warning': '#ffb86c',
      '--on-link': '#282a36',
      '--diff-add-fg': '#50fa7b', '--diff-add-bg': 'rgba(80, 250, 123, 0.13)',
      '--diff-del-fg': '#ff5555', '--diff-del-bg': 'rgba(255, 85, 85, 0.13)',
      '--diff-hunk-fg': '#8be9fd',
      '--tag-pill': '#bd93f9',
      '--edge-hot': '#f1fa8c', '--edge-flow': '#f8f8f2',
      '--patch-rebase': '#8be9fd', '--patch-cherry': '#ffb86c',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.55)', '--focus-ring': '#8be9fd',
    },
  },
  {
    id: 'solarized',
      dark: true,
    nameKey: 'themeSolarized',
    vars: {
      '--bg': '#002b36', '--bg-header': '#073642', '--bg-panel': '#073642',
      '--bg-input': '#0a3d4b', '--bg-canvas': '#002b36',
      '--bg-canvas-rgb': '0, 43, 54', '--bg-tooltip': 'rgba(0, 43, 54, 0.95)',
      '--border': '#0f4b5c', '--text': '#a9bdbd', '--text-dim': '#839496',
      '--text-faint': '#586e75', '--accent': '#dc322f', '--accent-hover': '#c22b28',
      '--link': '#268bd2', '--link-rgb': '38, 139, 210',
      '--ruler-line': '#0a3d4b', '--tick-line': '#0f4b5c',
      '--compare-ring': '#6c71c4',
      '--accent-rgb': '220, 50, 47', '--head-lane-rgb': '133, 153, 0',
      '--success': '#859900', '--danger': '#dc322f', '--warning': '#b58900',
      '--on-link': '#002b36',
      '--diff-add-fg': '#859900', '--diff-add-bg': 'rgba(133, 153, 0, 0.15)',
      '--diff-del-fg': '#dc322f', '--diff-del-bg': 'rgba(220, 50, 47, 0.15)',
      '--diff-hunk-fg': '#268bd2',
      '--tag-pill': '#6c71c4',
      '--edge-hot': '#b58900', '--edge-flow': '#fdf6e3',
      '--patch-rebase': '#2aa198', '--patch-cherry': '#cb4b16',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.55)', '--focus-ring': '#268bd2',
    },
  },
  {
    id: 'tokyo-night',
      dark: true,
    nameKey: 'themeTokyoNight',
    vars: {
      '--bg': '#1a1b26', '--bg-header': '#1f2335', '--bg-panel': '#1f2335',
      '--bg-input': '#16161e', '--bg-canvas': '#1a1b26',
      '--bg-canvas-rgb': '26, 27, 38', '--bg-tooltip': 'rgba(31, 35, 53, 0.95)',
      '--border': '#292e42', '--text': '#c0caf5', '--text-dim': '#a9b1d6',
      '--text-faint': '#565f89', '--accent': '#f7768e', '--accent-hover': '#e05f77',
      '--link': '#7aa2f7', '--link-rgb': '122, 162, 247',
      '--ruler-line': '#24283b', '--tick-line': '#3b4261',
      '--compare-ring': '#bb9af7',
      '--accent-rgb': '247, 118, 142', '--head-lane-rgb': '158, 206, 106',
      '--success': '#9ece6a', '--danger': '#f7768e', '--warning': '#e0af68',
      '--on-link': '#1a1b26',
      '--diff-add-fg': '#9ece6a', '--diff-add-bg': 'rgba(158, 206, 106, 0.15)',
      '--diff-del-fg': '#f7768e', '--diff-del-bg': 'rgba(247, 118, 142, 0.15)',
      '--diff-hunk-fg': '#7aa2f7',
      '--tag-pill': '#bb9af7',
      '--edge-hot': '#e0af68', '--edge-flow': '#c0caf5',
      '--patch-rebase': '#7dcfff', '--patch-cherry': '#ff9e64',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#7aa2f7',
    },
  },
  {
    id: 'catppuccin-mocha',
      dark: true,
    nameKey: 'themeCatppuccinMocha',
    vars: {
      '--bg': '#1e1e2e', '--bg-header': '#181825', '--bg-panel': '#181825',
      '--bg-input': '#313244', '--bg-canvas': '#1e1e2e',
      '--bg-canvas-rgb': '30, 30, 46', '--bg-tooltip': 'rgba(24, 24, 37, 0.95)',
      '--border': '#45475a', '--text': '#cdd6f4', '--text-dim': '#a6adc8',
      '--text-faint': '#6c7086', '--accent': '#f38ba8', '--accent-hover': '#e2728f',
      '--link': '#89b4fa', '--link-rgb': '137, 180, 250',
      '--ruler-line': '#313244', '--tick-line': '#585b70',
      '--compare-ring': '#cba6f7',
      '--accent-rgb': '243, 139, 168', '--head-lane-rgb': '166, 227, 161',
      '--success': '#a6e3a1', '--danger': '#f38ba8', '--warning': '#f9e2af',
      '--on-link': '#1e1e2e',
      '--diff-add-fg': '#a6e3a1', '--diff-add-bg': 'rgba(166, 227, 161, 0.15)',
      '--diff-del-fg': '#f38ba8', '--diff-del-bg': 'rgba(243, 139, 168, 0.15)',
      '--diff-hunk-fg': '#89b4fa',
      '--tag-pill': '#cba6f7',
      '--edge-hot': '#f9e2af', '--edge-flow': '#cdd6f4',
      '--patch-rebase': '#94e2d5', '--patch-cherry': '#fab387',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#89b4fa',
    },
  },
  {
    id: 'gruvbox-dark',
      dark: true,
    nameKey: 'themeGruvboxDark',
    vars: {
      '--bg': '#282828', '--bg-header': '#1d2021', '--bg-panel': '#3c3836',
      '--bg-input': '#32302f', '--bg-canvas': '#282828',
      '--bg-canvas-rgb': '40, 40, 40', '--bg-tooltip': 'rgba(60, 56, 54, 0.95)',
      '--border': '#504945', '--text': '#ebdbb2', '--text-dim': '#bdae93',
      '--text-faint': '#928374', '--accent': '#fb4934', '--accent-hover': '#e03c2a',
      '--link': '#83a598', '--link-rgb': '131, 165, 152',
      '--ruler-line': '#3c3836', '--tick-line': '#665c54',
      '--compare-ring': '#d3869b',
      '--accent-rgb': '251, 73, 52', '--head-lane-rgb': '184, 187, 38',
      '--success': '#b8bb26', '--danger': '#fb4934', '--warning': '#fabd2f',
      '--on-link': '#282828',
      '--diff-add-fg': '#b8bb26', '--diff-add-bg': 'rgba(184, 187, 38, 0.16)',
      '--diff-del-fg': '#fb4934', '--diff-del-bg': 'rgba(251, 73, 52, 0.15)',
      '--diff-hunk-fg': '#83a598',
      '--tag-pill': '#d3869b',
      '--edge-hot': '#fabd2f', '--edge-flow': '#ebdbb2',
      '--patch-rebase': '#8ec07c', '--patch-cherry': '#fe8019',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#83a598',
    },
  },
  {
    id: 'github-light',
      dark: false,
    nameKey: 'themeGithubLight',
    vars: {
      '--bg': '#ffffff', '--bg-header': '#f6f8fa', '--bg-panel': '#ffffff',
      '--bg-input': '#f6f8fa', '--bg-canvas': '#ffffff',
      '--bg-canvas-rgb': '255, 255, 255', '--bg-tooltip': 'rgba(255, 255, 255, 0.97)',
      '--border': '#d0d7de', '--text': '#1f2328', '--text-dim': '#57606a',
      '--text-faint': '#8c959f', '--accent': '#cf222e', '--accent-hover': '#a40e26',
      '--link': '#0969da', '--link-rgb': '9, 105, 218',
      '--ruler-line': '#d0d7de', '--tick-line': '#8c959f',
      '--compare-ring': '#8250df',
      '--accent-rgb': '207, 34, 46', '--head-lane-rgb': '26, 127, 55',
      '--success': '#1a7f37', '--danger': '#cf222e', '--warning': '#9a6700',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#1a7f37', '--diff-add-bg': '#dafbe1',
      '--diff-del-fg': '#cf222e', '--diff-del-bg': '#ffebe9',
      '--diff-hunk-fg': '#0550ae',
      '--tag-pill': '#8250df',
      '--edge-hot': '#9a6700', '--edge-flow': '#e3a008',
      '--patch-rebase': '#0891b2', '--patch-cherry': '#bc4c00',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(31, 35, 40, 0.15)', '--focus-ring': '#0969da',
    },
  },
  {
    id: 'solarized-light',
      dark: false,
    nameKey: 'themeSolarizedLight',
    vars: {
      '--bg': '#fdf6e3', '--bg-header': '#eee8d5', '--bg-panel': '#fdf6e3',
      '--bg-input': '#eee8d5', '--bg-canvas': '#fdf6e3',
      '--bg-canvas-rgb': '253, 246, 227', '--bg-tooltip': 'rgba(253, 246, 227, 0.97)',
      '--border': '#d9d2bd', '--text': '#586e75', '--text-dim': '#657b83',
      '--text-faint': '#93a1a1', '--accent': '#dc322f', '--accent-hover': '#c22b28',
      '--link': '#268bd2', '--link-rgb': '38, 139, 210',
      '--ruler-line': '#e3dcc8', '--tick-line': '#93a1a1',
      '--compare-ring': '#6c71c4',
      '--accent-rgb': '220, 50, 47', '--head-lane-rgb': '133, 153, 0',
      '--success': '#859900', '--danger': '#dc322f', '--warning': '#b58900',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#859900', '--diff-add-bg': 'rgba(133, 153, 0, 0.14)',
      '--diff-del-fg': '#dc322f', '--diff-del-bg': 'rgba(220, 50, 47, 0.12)',
      '--diff-hunk-fg': '#268bd2',
      '--tag-pill': '#6c71c4',
      '--edge-hot': '#b58900', '--edge-flow': '#cb4b16',
      '--patch-rebase': '#2aa198', '--patch-cherry': '#cb4b16',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(101, 123, 131, 0.2)', '--focus-ring': '#268bd2',
    },
  },
  {
    id: 'catppuccin-latte',
      dark: false,
    nameKey: 'themeCatppuccinLatte',
    vars: {
      '--bg': '#eff1f5', '--bg-header': '#e6e9ef', '--bg-panel': '#e6e9ef',
      '--bg-input': '#dce0e8', '--bg-canvas': '#eff1f5',
      '--bg-canvas-rgb': '239, 241, 245', '--bg-tooltip': 'rgba(239, 241, 245, 0.97)',
      '--border': '#bcc0cc', '--text': '#4c4f69', '--text-dim': '#6c6f85',
      '--text-faint': '#9ca0b0', '--accent': '#d20f39', '--accent-hover': '#b40c30',
      '--link': '#1e66f5', '--link-rgb': '30, 102, 245',
      '--ruler-line': '#ccd0da', '--tick-line': '#8c8fa1',
      '--compare-ring': '#8839ef',
      '--accent-rgb': '210, 15, 57', '--head-lane-rgb': '64, 160, 43',
      '--success': '#40a02b', '--danger': '#d20f39', '--warning': '#df8e1d',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#40a02b', '--diff-add-bg': 'rgba(64, 160, 43, 0.14)',
      '--diff-del-fg': '#d20f39', '--diff-del-bg': 'rgba(210, 15, 57, 0.10)',
      '--diff-hunk-fg': '#1e66f5',
      '--tag-pill': '#8839ef',
      '--edge-hot': '#df8e1d', '--edge-flow': '#fe640b',
      '--patch-rebase': '#179299', '--patch-cherry': '#fe640b',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(76, 79, 105, 0.18)', '--focus-ring': '#1e66f5',
    },
  },
  {
    id: 'tokyo-night-light',
      dark: false,
    nameKey: 'themeTokyoNightLight',
    vars: {
      '--bg': '#d5d6db', '--bg-header': '#cbccd1', '--bg-panel': '#e1e2e7',
      '--bg-input': '#c4c5cb', '--bg-canvas': '#d5d6db',
      '--bg-canvas-rgb': '213, 214, 219', '--bg-tooltip': 'rgba(225, 226, 231, 0.97)',
      '--border': '#b7b9c4', '--text': '#343b58', '--text-dim': '#565a6e',
      '--text-faint': '#8a8fa8', '--accent': '#8c4351', '--accent-hover': '#753844',
      '--link': '#34548a', '--link-rgb': '52, 84, 138',
      '--ruler-line': '#c4c5cb', '--tick-line': '#8a8fa8',
      '--compare-ring': '#5a4a78',
      '--accent-rgb': '140, 67, 81', '--head-lane-rgb': '72, 94, 48',
      '--success': '#485e30', '--danger': '#8c4351', '--warning': '#8f5e15',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#485e30', '--diff-add-bg': 'rgba(72, 94, 48, 0.14)',
      '--diff-del-fg': '#8c4351', '--diff-del-bg': 'rgba(140, 67, 81, 0.12)',
      '--diff-hunk-fg': '#34548a',
      '--tag-pill': '#5a4a78',
      '--edge-hot': '#8f5e15', '--edge-flow': '#965027',
      '--patch-rebase': '#166775', '--patch-cherry': '#965027',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(52, 59, 88, 0.18)', '--focus-ring': '#34548a',
    },
  },
  {
    id: 'eye-care-green',
      dark: false,
    nameKey: 'themeEyeCareGreen',
    vars: {
      '--bg': '#c7edcc', '--bg-header': '#b9e4c0', '--bg-panel': '#d3f1d8',
      '--bg-input': '#b9e4c0', '--bg-canvas': '#c7edcc',
      '--bg-canvas-rgb': '199, 237, 204', '--bg-tooltip': 'rgba(211, 241, 216, 0.97)',
      '--border': '#9ecfa8', '--text': '#2e3b33', '--text-dim': '#4f6b57',
      '--text-faint': '#7a9a82', '--accent': '#cf4448', '--accent-hover': '#b53a3e',
      '--link': '#2f7cd6', '--link-rgb': '47, 124, 214',
      '--ruler-line': '#a9d7b2', '--tick-line': '#6f9a79',
      '--compare-ring': '#8250df',
      '--accent-rgb': '207, 68, 72', '--head-lane-rgb': '26, 127, 55',
      '--success': '#1a7f37', '--danger': '#cf4448', '--warning': '#9a6700',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#1a7f37', '--diff-add-bg': 'rgba(26, 127, 55, 0.14)',
      '--diff-del-fg': '#cf4448', '--diff-del-bg': 'rgba(207, 68, 72, 0.12)',
      '--diff-hunk-fg': '#2f7cd6',
      '--tag-pill': '#8250df',
      '--edge-hot': '#b58900', '--edge-flow': '#cb4b16',
      '--patch-rebase': '#0f8a8a', '--patch-cherry': '#cb4b16',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(46, 59, 51, 0.18)', '--focus-ring': '#2f7cd6',
    },
  },
  {
    id: 'sepia',
      dark: false,
    nameKey: 'themeSepia',
    vars: {
      '--bg': '#f0e6d2', '--bg-header': '#e8dcc4', '--bg-panel': '#f6efe0',
      '--bg-input': '#e8dcc4', '--bg-canvas': '#f0e6d2',
      '--bg-canvas-rgb': '240, 230, 210', '--bg-tooltip': 'rgba(246, 239, 224, 0.97)',
      '--border': '#d3c4a4', '--text': '#4a3f2e', '--text-dim': '#6d5f49',
      '--text-faint': '#9a8a6d', '--accent': '#b84c2b', '--accent-hover': '#a03f22',
      '--link': '#1f6fb2', '--link-rgb': '31, 111, 178',
      '--ruler-line': '#ddd0b4', '--tick-line': '#a39070',
      '--compare-ring': '#7a5cbe',
      '--accent-rgb': '184, 76, 43', '--head-lane-rgb': '46, 125, 50',
      '--success': '#2e7d32', '--danger': '#b84c2b', '--warning': '#8a6d00',
      '--on-link': '#ffffff',
      '--diff-add-fg': '#2e7d32', '--diff-add-bg': 'rgba(46, 125, 50, 0.14)',
      '--diff-del-fg': '#b84c2b', '--diff-del-bg': 'rgba(184, 76, 43, 0.12)',
      '--diff-hunk-fg': '#1f6fb2',
      '--tag-pill': '#7a5cbe',
      '--edge-hot': '#8a6d00', '--edge-flow': '#b85c00',
      '--patch-rebase': '#0e7c7b', '--patch-cherry': '#b85c00',
      '--gap-break': '#8a5a2a',
      '--shadow': 'rgba(74, 63, 46, 0.2)', '--focus-ring': '#1f6fb2',
    },
  },
  {
    id: 'everforest',
      dark: true,
    nameKey: 'themeEverforest',
    vars: {
      '--bg': '#2d353b', '--bg-header': '#272f34', '--bg-panel': '#3d484d',
      '--bg-input': '#343e44', '--bg-canvas': '#2d353b',
      '--bg-canvas-rgb': '45, 53, 59', '--bg-tooltip': 'rgba(61, 72, 77, 0.95)',
      '--border': '#4b565c', '--text': '#d3c6aa', '--text-dim': '#9da9a0',
      '--text-faint': '#6f7a72', '--accent': '#e67e80', '--accent-hover': '#d06a6c',
      '--link': '#7fbbb3', '--link-rgb': '127, 187, 179',
      '--ruler-line': '#3a444a', '--tick-line': '#5a666c',
      '--compare-ring': '#d699b6',
      '--accent-rgb': '230, 126, 128', '--head-lane-rgb': '167, 192, 128',
      '--success': '#a7c080', '--danger': '#e67e80', '--warning': '#dbbc7f',
      '--on-link': '#2d353b',
      '--diff-add-fg': '#a7c080', '--diff-add-bg': 'rgba(167, 192, 128, 0.15)',
      '--diff-del-fg': '#e67e80', '--diff-del-bg': 'rgba(230, 126, 128, 0.15)',
      '--diff-hunk-fg': '#7fbbb3',
      '--tag-pill': '#d699b6',
      '--edge-hot': '#dbbc7f', '--edge-flow': '#d3c6aa',
      '--patch-rebase': '#83c092', '--patch-cherry': '#e69875',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.5)', '--focus-ring': '#7fbbb3',
    },
  },
  {
    id: 'ocean',
      dark: true,
    nameKey: 'themeOcean',
    vars: {
      '--bg': '#0e3a5c', '--bg-header': '#0a2e4a', '--bg-panel': '#134a70',
      '--bg-input': '#0a2e4a', '--bg-canvas': '#0e3a5c',
      '--bg-canvas-rgb': '14, 58, 92', '--bg-tooltip': 'rgba(19, 74, 112, 0.95)',
      '--border': '#1d5a86', '--text': '#d8e8f6', '--text-dim': '#93b4cc',
      '--text-faint': '#5d7f9a', '--accent': '#ff6b6b', '--accent-hover': '#e05555',
      '--link': '#4cc3ff', '--link-rgb': '76, 195, 255',
      '--ruler-line': '#14476d', '--tick-line': '#2f6f9c',
      '--compare-ring': '#b388ff',
      '--accent-rgb': '255, 107, 107', '--head-lane-rgb': '52, 199, 89',
      '--success': '#34c759', '--danger': '#ff6b6b', '--warning': '#f5c542',
      '--on-link': '#0e3a5c',
      '--diff-add-fg': '#4ade80', '--diff-add-bg': 'rgba(74, 222, 128, 0.16)',
      '--diff-del-fg': '#ff7b72', '--diff-del-bg': 'rgba(255, 107, 107, 0.16)',
      '--diff-hunk-fg': '#4cc3ff',
      '--tag-pill': '#b388ff',
      '--edge-hot': '#ffd166', '--edge-flow': '#d8e8f6',
      '--patch-rebase': '#26c6da', '--patch-cherry': '#ffa726',
      '--gap-break': '#a06a3a',
      '--shadow': 'rgba(0, 0, 0, 0.55)', '--focus-ring': '#4cc3ff',
    },
  },
  {
    // Kanagawa (rebelot/kanagawa.nvim): sumi-ink surfaces, wave blue and
    // autumn accents. Faithful to the palette's canonical hex values.
    id: 'kanagawa',
      dark: true,
    nameKey: 'themeKanagawa',
    vars: {
      '--bg': '#1f1f28', '--bg-header': '#16161d', '--bg-panel': '#16161d',
      '--bg-input': '#2a2a37', '--bg-canvas': '#1f1f28',
      '--bg-canvas-rgb': '31, 31, 40', '--bg-tooltip': 'rgba(22, 22, 29, 0.96)',
      '--border': '#2a2a37', '--text': '#dcd7ba', '--text-dim': '#938aa9',
      '--text-faint': '#727169', '--accent': '#e46876', '--accent-hover': '#c9525f',
      '--link': '#7e9cd8', '--link-rgb': '126, 156, 216',
      '--ruler-line': '#2a2a37', '--tick-line': '#54546d',
      '--compare-ring': '#957fb8',
      '--accent-rgb': '228, 104, 118', '--head-lane-rgb': '152, 187, 108',
      '--success': '#98bb6c', '--danger': '#e46876', '--warning': '#ff9e3b',
      '--on-link': '#1f1f28',
      '--diff-add-fg': '#98bb6c', '--diff-add-bg': 'rgba(152, 187, 108, 0.15)',
      '--diff-del-fg': '#e46876', '--diff-del-bg': 'rgba(228, 104, 118, 0.15)',
      '--diff-hunk-fg': '#7e9cd8',
      '--tag-pill': '#957fb8',
      '--edge-hot': '#e6c384', '--edge-flow': '#f2d5a0',
      '--patch-rebase': '#7fb4ca', '--patch-cherry': '#ffa066',
      '--gap-break': '#dca561',
      '--shadow': 'rgba(10, 10, 14, 0.55)', '--focus-ring': '#7e9cd8',
    },
  },
  {
    // Rosé Pine (rose-pine/pine): quiet rose-gray surfaces, muted and
    // low-chroma — the palette's own base/surface/overlay layering.
    id: 'rose-pine',
      dark: true,
    nameKey: 'themeRosePine',
    vars: {
      '--bg': '#191724', '--bg-header': '#1f1d2e', '--bg-panel': '#1f1d2e',
      '--bg-input': '#26233a', '--bg-canvas': '#191724',
      '--bg-canvas-rgb': '25, 23, 36', '--bg-tooltip': 'rgba(31, 29, 46, 0.96)',
      '--border': '#403d52', '--text': '#e0def4', '--text-dim': '#908caa',
      '--text-faint': '#6e6a86', '--accent': '#eb6f92', '--accent-hover': '#d8557d',
      '--link': '#9ccfd8', '--link-rgb': '156, 207, 216',
      '--ruler-line': '#26233a', '--tick-line': '#565268',
      '--compare-ring': '#c4a7e7',
      '--accent-rgb': '235, 111, 146', '--head-lane-rgb': '49, 116, 143',
      '--success': '#31748f', '--danger': '#eb6f92', '--warning': '#f6c177',
      '--on-link': '#191724',
      '--diff-add-fg': '#56949f', '--diff-add-bg': 'rgba(86, 148, 159, 0.16)',
      '--diff-del-fg': '#eb6f92', '--diff-del-bg': 'rgba(235, 111, 146, 0.14)',
      '--diff-hunk-fg': '#c4a7e7',
      '--tag-pill': '#c4a7e7',
      '--edge-hot': '#f6c177', '--edge-flow': '#fdf0d5',
      '--patch-rebase': '#9ccfd8', '--patch-cherry': '#f6c177',
      '--gap-break': '#bfa173',
      '--shadow': 'rgba(10, 9, 16, 0.55)', '--focus-ring': '#9ccfd8',
    },
  },
  {
    // Night Owl (Sarah Drasner): designed for long code-reading sessions —
    // deep sea-blue base, high-contrast pastels, carefully accessible.
    id: 'night-owl',
      dark: true,
    nameKey: 'themeNightOwl',
    vars: {
      '--bg': '#011627', '--bg-header': '#011021', '--bg-panel': '#011021',
      '--bg-input': '#122d42', '--bg-canvas': '#011627',
      '--bg-canvas-rgb': '1, 22, 39', '--bg-tooltip': 'rgba(1, 16, 33, 0.96)',
      '--border': '#14405e', '--text': '#d6deeb', '--text-dim': '#8badc1',
      '--text-faint': '#5f7e97', '--accent': '#c792ea', '--accent-hover': '#b07ed8',
      '--link': '#82aaff', '--link-rgb': '130, 170, 255',
      '--ruler-line': '#0d2b45', '--tick-line': '#37557a',
      '--compare-ring': '#c792ea',
      '--accent-rgb': '199, 146, 234', '--head-lane-rgb': '173, 219, 103',
      '--success': '#addb67', '--danger': '#ef5350', '--warning': '#ffcb8b',
      '--on-link': '#011627',
      '--diff-add-fg': '#addb67', '--diff-add-bg': 'rgba(173, 219, 103, 0.15)',
      '--diff-del-fg': '#ef5350', '--diff-del-bg': 'rgba(239, 83, 80, 0.15)',
      '--diff-hunk-fg': '#82aaff',
      '--tag-pill': '#c792ea',
      '--edge-hot': '#ffcb8b', '--edge-flow': '#ffe3ad',
      '--patch-rebase': '#7fdbca', '--patch-cherry': '#f78c6c',
      '--gap-break': '#c79a6b',
      '--shadow': 'rgba(0, 10, 20, 0.6)', '--focus-ring': '#82aaff',
    },
  },
  {
    // Ayu Mirage (ayu-theme): warm Mirage surfaces, the signature orange
    // accent against teal-blue support colors.
    id: 'ayu-mirage',
      dark: true,
    nameKey: 'themeAyuMirage',
    vars: {
      '--bg': '#1f2430', '--bg-header': '#222839', '--bg-panel': '#222839',
      '--bg-input': '#2f3a50', '--bg-canvas': '#1f2430',
      '--bg-canvas-rgb': '31, 36, 48', '--bg-tooltip': 'rgba(34, 40, 57, 0.96)',
      '--border': '#39424f', '--text': '#cbccc6', '--text-dim': '#8a9199',
      '--text-faint': '#606b80', '--accent': '#ff9940', '--accent-hover': '#e88a35',
      '--link': '#73d0ff', '--link-rgb': '115, 208, 255',
      '--ruler-line': '#2a3549', '--tick-line': '#4d5666',
      '--compare-ring': '#d2a6ff',
      '--accent-rgb': '255, 153, 64', '--head-lane-rgb': '170, 217, 76',
      '--success': '#aad94c', '--danger': '#f07178', '--warning': '#ffb454',
      '--on-link': '#1f2430',
      '--diff-add-fg': '#aad94c', '--diff-add-bg': 'rgba(170, 217, 76, 0.14)',
      '--diff-del-fg': '#f07178', '--diff-del-bg': 'rgba(240, 113, 120, 0.13)',
      '--diff-hunk-fg': '#73d0ff',
      '--tag-pill': '#d2a6ff',
      '--edge-hot': '#ffd173', '--edge-flow': '#ffe9b3',
      '--patch-rebase': '#5ccfe6', '--patch-cherry': '#ff9940',
      '--gap-break': '#bd8a56',
      '--shadow': 'rgba(8, 10, 16, 0.55)', '--focus-ring': '#73d0ff',
    },
  },
  {
    // Vesper (rauno-freitz/vesper.nvim): near-black charcoal, four accent
    // colors, nothing else — maximal restraint, maximal focus.
    id: 'vesper',
      dark: true,
    nameKey: 'themeVesper',
    vars: {
      '--bg': '#101010', '--bg-header': '#161616', '--bg-panel': '#161616',
      '--bg-input': '#232323', '--bg-canvas': '#101010',
      '--bg-canvas-rgb': '16, 16, 16', '--bg-tooltip': 'rgba(22, 22, 22, 0.96)',
      '--border': '#2e2e2e', '--text': '#f2f2f2', '--text-dim': '#8b8b8b',
      '--text-faint': '#575757', '--accent': '#ff5c5c', '--accent-hover': '#e64f4f',
      '--link': '#9ca8ff', '--link-rgb': '156, 168, 255',
      '--ruler-line': '#232323', '--tick-line': '#4a4a4a',
      '--compare-ring': '#9ca8ff',
      '--accent-rgb': '255, 92, 92', '--head-lane-rgb': '153, 255, 228',
      '--success': '#99ffe4', '--danger': '#ff5c5c', '--warning': '#fbdf9a',
      '--on-link': '#101010',
      '--diff-add-fg': '#99ffe4', '--diff-add-bg': 'rgba(153, 255, 228, 0.10)',
      '--diff-del-fg': '#ff5c5c', '--diff-del-bg': 'rgba(255, 92, 92, 0.12)',
      '--diff-hunk-fg': '#9ca8ff',
      '--tag-pill': '#9ca8ff',
      '--edge-hot': '#fbdf9a', '--edge-flow': '#fef7e3',
      '--patch-rebase': '#99ffe4', '--patch-cherry': '#fbdf9a',
      '--gap-break': '#8f8577',
      '--shadow': 'rgba(0, 0, 0, 0.6)', '--focus-ring': '#99ffe4',
    },
  },
  {
    // Flexoki (kepano/flexoki): ink-on-paper high contrast, dark half.
    id: 'flexoki-dark',
      dark: true,
    nameKey: 'themeFlexokiDark',
    vars: {
      '--bg': '#100f0f', '--bg-header': '#1c1b1a', '--bg-panel': '#1c1b1a',
      '--bg-input': '#282726', '--bg-canvas': '#100f0f',
      '--bg-canvas-rgb': '16, 15, 15', '--bg-tooltip': 'rgba(28, 27, 26, 0.96)',
      '--border': '#343231', '--text': '#cecdc3', '--text-dim': '#878580',
      '--text-faint': '#5f5e5a', '--accent': '#d14d41', '--accent-hover': '#b8433a',
      '--link': '#4385be', '--link-rgb': '67, 133, 190',
      '--ruler-line': '#282726', '--tick-line': '#57554f',
      '--compare-ring': '#8b7ec8',
      '--accent-rgb': '209, 77, 65', '--head-lane-rgb': '135, 154, 57',
      '--success': '#879a39', '--danger': '#d14d41', '--warning': '#d0a215',
      '--on-link': '#100f0f',
      '--diff-add-fg': '#879a39', '--diff-add-bg': 'rgba(135, 154, 57, 0.15)',
      '--diff-del-fg': '#d14d41', '--diff-del-bg': 'rgba(209, 77, 65, 0.13)',
      '--diff-hunk-fg': '#4385be',
      '--tag-pill': '#8b7ec8',
      '--edge-hot': '#d0a215', '--edge-flow': '#ecd77a',
      '--patch-rebase': '#3aa99f', '--patch-cherry': '#da702c',
      '--gap-break': '#8a7a55',
      '--shadow': 'rgba(0, 0, 0, 0.55)', '--focus-ring': '#4385be',
    },
  },
  {
    // Flexoki light half: warm paper, ink text, muted 900-series accents —
    // the readability-first light counterpart.
    id: 'flexoki-light',
      dark: false,
    nameKey: 'themeFlexokiLight',
    vars: {
      '--bg': '#fffcf0', '--bg-header': '#f2f0e5', '--bg-panel': '#f2f0e5',
      '--bg-input': '#e6e2cc', '--bg-canvas': '#fffcf0',
      '--bg-canvas-rgb': '255, 252, 240', '--bg-tooltip': 'rgba(255, 252, 240, 0.97)',
      '--border': '#cecdc3', '--text': '#100f0f', '--text-dim': '#6f6e69',
      '--text-faint': '#878580', '--accent': '#af3029', '--accent-hover': '#96271f',
      '--link': '#205ea6', '--link-rgb': '32, 94, 166',
      '--ruler-line': '#e6e2cc', '--tick-line': '#b8b6af',
      '--compare-ring': '#5e409d',
      '--accent-rgb': '175, 48, 41', '--head-lane-rgb': '102, 128, 11',
      '--success': '#66800b', '--danger': '#d14d41', '--warning': '#ad8301',
      '--on-link': '#fffcf0',
      '--diff-add-fg': '#66800b', '--diff-add-bg': 'rgba(102, 128, 11, 0.12)',
      '--diff-del-fg': '#d14d41', '--diff-del-bg': 'rgba(209, 77, 65, 0.10)',
      '--diff-hunk-fg': '#205ea6',
      '--tag-pill': '#5e409d',
      '--edge-hot': '#ad8301', '--edge-flow': '#8f6c00',
      '--patch-rebase': '#24837b', '--patch-cherry': '#bc5215',
      '--gap-break': '#857f6f',
      '--shadow': 'rgba(60, 50, 30, 0.18)', '--focus-ring': '#205ea6',
    },
  },
];

export function applyTheme(themeId: string) {
  const def = THEMES.find(t => t.id === themeId) ?? THEMES[0];
  const root = document.documentElement;
  for (const [k, v] of Object.entries(def.vars)) {
    root.style.setProperty(k, v);
  }
  root.dataset.theme = def.id;
}

/** Read a CSS custom property at draw time (D3 canvas colors). */
export function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Open a URL in the system browser (Tauri opener plugin, window.open fallback). */
export async function openExternal(url: string) {
  try {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
  } catch {
    window.open(url, '_blank');
  }
}

// ---------------------------------------------------------------------------

interface SettingsCtx {
  lang: Lang;
  theme: string;
  /** Whether stale branches (tips outside the loaded window) are processed
   *  and shown; persisted as gtv_show_stale. */
  showStaleBranches: boolean;
  /** Hide remote-tracking refs (origin/*) from badge/tooltip/detail layers;
   *  persisted as gtv_hide_remotes. */
  hideRemotes: boolean;
  /** Lane-inactivity threshold in days; 0 disables collapsing.
   *  Persisted as gtv_inactive_days. */
  inactiveDays: number;
  setInactiveDays: (d: number) => void;
  /** Background 60s fetch of the active tab's remotes (spec 4.3); persisted
   *  as gtv_autofetch. App mirrors this into the backend toggle at startup
   *  AND on every change: the backend AppState defaults to TRUE
   *  (commands.rs), so the sync effect's startup job is the OFF direction
   *  -- a user who disabled auto-fetch must not be silently re-enabled on
   *  relaunch (fc39526 wording; final-review FR-L3). */
  autoFetch: boolean;
  setAutoFetch: (v: boolean) => void;
  setLang: (l: Lang) => void;
  setTheme: (t: string) => void;
  setShowStaleBranches: (v: boolean) => void;
  setHideRemotes: (v: boolean) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<SettingsCtx | null>(null);

function initialLang(): Lang {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'zh' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  // Apply the persisted theme synchronously in the initializer: the Timeline
  // canvas reads CSS vars at draw time (child effect), so they must be on
  // :root before the first paint, not in a provider effect.
  const [theme, setThemeState] = useState<string>(() => {
    const id = localStorage.getItem(THEME_KEY) ?? 'midnight';
    applyTheme(id);
    return id;
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const setLang = (l: Lang) => {
    localStorage.setItem(LANG_KEY, l);
    setLangState(l);
  };
  const setTheme = (id: string) => {
    localStorage.setItem(THEME_KEY, id);
    applyTheme(id);
    setThemeState(id);
  };
  // Default on: preserve the long-standing "all branches" behavior.
  const [showStaleBranches, setShowStaleBranchesState] = useState(
    () => localStorage.getItem(STALE_KEY) !== '0',
  );
  const setShowStaleBranches = (v: boolean) => {
    localStorage.setItem(STALE_KEY, v ? '1' : '0');
    setShowStaleBranchesState(v);
  };

  // Default off: preserve the long-standing "remote refs shown" behavior.
  const [hideRemotes, setHideRemotesState] = useState(
    // Default ON: local branches only until the user opts remote lanes in.
    () => localStorage.getItem(HIDE_REMOTES_KEY) !== '0',
  );
  const setHideRemotes = (v: boolean) => {
    localStorage.setItem(HIDE_REMOTES_KEY, v ? '1' : '0');
    setHideRemotesState(v);
  };

  const [inactiveDays, setInactiveDaysState] = useState<number>(() => {
    const v = parseInt(localStorage.getItem(INACTIVE_DAYS_KEY) ?? '90', 10);
    return Number.isFinite(v) && v >= 0 ? v : 90;
  });
  const setInactiveDays = (d: number) => {
    localStorage.setItem(INACTIVE_DAYS_KEY, String(d));
    setInactiveDaysState(d);
  };

  // Default on (spec 4.3): "the active tab refreshes live" is the headline
  // feature of the request -- shipping it behind an opt-in would hide it.
  // A fetch only writes refs/remotes and objects (whitelist item 2) and
  // fails silently, so on-by-default disturbs nobody.
  const [autoFetch, setAutoFetchState] = useState(
    () => localStorage.getItem(AUTOFETCH_KEY) !== '0',
  );
  const setAutoFetch = (v: boolean) => {
    localStorage.setItem(AUTOFETCH_KEY, v ? '1' : '0');
    setAutoFetchState(v);
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    let s = DICTS[lang][key] ?? DICTS.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
    }
    return s;
  };

  return <Ctx.Provider value={{ lang, theme, showStaleBranches, hideRemotes, inactiveDays, autoFetch, setLang, setTheme, setShowStaleBranches, setHideRemotes, setInactiveDays, setAutoFetch, t }}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings outside SettingsProvider');
  return ctx;
}
