export const LOCALE_STORAGE_KEY = "stg-locale";
export const SUPPORTED_LOCALES = ["zh", "en"];

let activeLocale = "zh";

export function normalizeLocale(value) {
  return value === "en" ? "en" : "zh";
}

export function getStoredLocale() {
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return normalizeLocale(stored);
  } catch {
    return "zh";
  }
}

export function getLocale() {
  return activeLocale;
}

export function setActiveLocale(locale) {
  const next = normalizeLocale(locale);
  activeLocale = next;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return next;
}

export function resetLocale() {
  activeLocale = "zh";
  try {
    window.localStorage.removeItem(LOCALE_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export const dictionaries = {
  zh: {
    "brand.name": "软件时光馆",
    "brand.enName": "Software Museum",
    "brand.monogram": "时",
    "brand.seal": "藏",
    "brand.heroTop": "软件",
    "brand.heroBottom": "时光馆",
    "brand.heroSubtitle": "Software Museum",
    "brand.eyebrow": "COMMUNITY SOFTWARE ARCHIVE",
    "brand.headerMono": "SOFTWARE MUSEUM",
    "brand.metaDescription":
      "软件时光馆（Software Museum）：由社区共同维护的 UGC 平台，收集与怀念软件各个版本的信息、界面与回忆。",

    "nav.skipToMain": "跳到主要内容",
    "nav.back": "返回上一页",
    "nav.help": "帮助",
    "nav.helpAria": "查看帮助与本馆说明",
    "nav.switchLangLabel": "EN",
    "nav.switchLangAria": "切换语言为英文",
    "nav.switchLangTitle": "Switch to English",
    "nav.login": "登录 / 注册",
    "nav.accountMenu": "账号菜单",
    "nav.accountLabel": "账号 / ACCOUNT",
    "nav.signedIn": "已登录",
    "nav.profile": "我的主页",
    "nav.favorites": "我的收藏",
    "nav.createSeries": "发布系列",
    "nav.drafts": "我的草稿",
    "nav.logout": "退出登录",
    "nav.footerTagline": "软件时光馆 · 由社区共同维护",
    "nav.footerHelp": "帮助",
    "nav.footerContribute": "投稿 ↗",
    "nav.loadingArchive": "正在翻阅馆藏…",

    "home.aside":
      "这里收藏的不是软件本身，而是它们曾经被打开的样子：安装界面、默认壁纸、更新日志，以及围绕它们的争论。",
    "home.readGuide": "阅读帮助与本馆说明 →",
    "home.searchPlaceholder": "输入软件名称、版本号或平台…",
    "home.browseAll": "浏览全部系列",
    "home.indexTitle": "馆藏索引",
    "home.indexEyebrow": "CLIPPINGS / INDEX OF COLLECTION",
    "home.indexMeta": "{count} 份剪报 · 按最近更新排序",
    "home.empty": "还没有收录系列。登录后可创建第一份馆藏。",
    "home.versionsCount": "{count} 个版本",
    "home.enterSeries": "进入系列 →",

    "search.eyebrow": "检 索",
    "search.ariaLabel": "检索馆藏",
    "search.defaultPlaceholder": "搜索软件系列名称或关键词…",
    "search.example": "例：Firefox / Winamp",
    "search.submitAria": "搜索",

    "seriesList.eyebrow": "COLLECTION INDEX / 软件系列总目",
    "seriesList.title": "浏览全部系列",
    "seriesList.subtitle": "按软件名称、分类或首字母检索，查看每个系列的历代版本。",
    "seriesList.letterAria": "按首字母筛选",
    "seriesList.letterAll": "全部",
    "seriesList.browseByCategory": "按用途浏览",
    "seriesList.categoriesEyebrow": "CATEGORIES",
    "seriesList.aboutSeriesTitle": "关于系列",
    "seriesList.aboutSeriesBody": "同一款软件的各平台版本与截图归档于同一个系列。",
    "seriesList.createSeries": "创建系列 ↗",
    "seriesList.sortAria": "系列排序",
    "seriesList.sortRecent": "最近更新",
    "seriesList.sortName": "名称排序",
    "seriesList.empty": "没有找到匹配的系列，试试其他关键词或分类。",
    "seriesList.entriesCount": "{count} 个版本",
    "seriesList.viewSeries": "查看系列 ↗",

    "seriesDetail.breadcrumbRoot": "馆藏目录",
    "seriesDetail.addVersion": "＋ 添加版本",
    "seriesDetail.overviewHeading": "系列简介",
    "seriesDetail.catalogCardTitle": "CATALOG / 档案卡片",
    "seriesDetail.catalogYears": "收录跨度",
    "seriesDetail.catalogPlatforms": "适用平台",
    "seriesDetail.catalogUpdated": "最近更新",
    "seriesDetail.timelineTitle": "版本时间线",
    "seriesDetail.findVersion": "查找版本",
    "seriesDetail.findPlaceholder": "输入版本号或时间，如 3.6、2010",
    "seriesDetail.platformFilter": "平台筛选",
    "seriesDetail.platformNotice":
      "当前展示 {platform} 平台版本链，切换平台可查看其他平台的版本记录。",
    "seriesDetail.chainStats": "共 {total} 个版本 · 当前展示 {shown} 个",
    "seriesDetail.emptyVersions": "暂未收录匹配的版本，可点击上方按钮添加记录。",
    "seriesDetail.releaseTime": "发布时间：{date}",
    "seriesDetail.dateTbd": "待考证",
    "seriesDetail.collapseChain": "收起版本链 ↑",
    "seriesDetail.expandChain": "查看 {platform} 完整版本链 →",
    "seriesDetail.editButton": "编辑系列资料",
    "seriesDetail.deleteButton": "删除系列",
    "seriesDetail.contributorsDesc": "完善系列名称、介绍、分类与平台资料",
    "seriesDetail.revisionField.name": "系列名称",
    "seriesDetail.revisionField.description": "系列简介",
    "seriesDetail.revisionField.category": "软件分类",
    "seriesDetail.revisionField.platforms": "适用平台",
    "seriesDetail.revisionField.status": "状态",

    "versionDetail.eyebrow": "VERSION RECORD / NO. {id}",
    "versionDetail.releasedPrefix": "{date} 发布 / ",
    "versionDetail.favoriteLabel": "条目",
    "versionDetail.editButton": "编辑版本资料",
    "versionDetail.deleteButton": "删除版本",
    "versionDetail.backToSeries": "← 所属系列：{name}",
    "versionDetail.interfacesHeading": "界面截图",
    "versionDetail.zoomScreenshot": "放大截图 {index}",
    "versionDetail.figureCaption": "图 01 · {caption}",
    "versionDetail.sourceLabel": "资料链接：",
    "versionDetail.contributeButton": "＋ 补充或纠正资料",
    "versionDetail.traceableNote": "每一次修改均保留历史版本与贡献署名，资料可追溯。",
    "versionDetail.infoBadge": "档",
    "versionDetail.infoHeading": "版本信息",
    "versionDetail.defaultScreenshotName": "版本截图",
    "versionDetail.lastUpdated": "最近更新",
    "versionDetail.contributorsHeading": "共同贡献者",
    "versionDetail.contributorsHeadingCount": "共同贡献者 · {count} 人",
    "versionDetail.contributorsSample": "林间　陈默　旧电脑收藏家",
    "versionDetail.contributorsDesc": "补充截图、校对时间与发布资料",
    "versionDetail.contributorsEmpty": "暂未记录贡献者。",
    "versionDetail.contributorEdits": "{count} 次修订",
    "versionDetail.contributorLastEdited": "最近编辑 {date}",
    "versionDetail.viewContributors": "查看全部贡献者 →",
    "versionDetail.revisionsNote": "每次修订均留存历史记录",
    "versionDetail.viewRevisions": "查看修改历史 ↗",
    "versionDetail.adjacentVersions": "相邻版本 / {platform}",
    "versionDetail.modalRevisions": "修改历史",
    "versionDetail.loadingRecord": "正在读取档案…",
    "versionDetail.revisionSummary": "{date} · {author} · 查看修订前正文",
    "versionDetail.revisionNoSummary": "第 {no} 次修订 · {date} · {author}",
    "versionDetail.revisionField.versionNumber": "版本号",
    "versionDetail.revisionField.platform": "适用平台",
    "versionDetail.revisionField.releaseDate": "发布日期",
    "versionDetail.revisionField.description": "版本说明",
    "versionDetail.revisionField.status": "状态",
    "versionDetail.revisionField.numberStatus": "版本号状态",
    "versionDetail.revisionField.numberText": "版本号范围",
    "versionDetail.revisionField.dateStatus": "日期状态",
    "versionDetail.revisionField.releaseDateText": "日期范围",
    "versionDetail.revisionField.iconChoice": "图标选择",
    "versionDetail.revisionField.screenshotsOmitted": "截图暂缺",
    "versionDetail.revisionAdded": "设为：{value}",
    "versionDetail.revisionCleared": "清空（原：{value}）",
    "versionDetail.revisionChanged": "{oldValue} → {newValue}",
    "versionDetail.noRevisions": "尚无修改记录。保存编辑后，修订记录会保留在这里。",

    "browserExhibit.ariaLabel": "Firefox 历史界面排版示意，非原始截图",
    "browserExhibit.windowTitle": "Mozilla Firefox — 起始页",
    "browserExhibit.menuBar": "文件(F)　编辑(E)　查看(V)　历史(S)　书签(B)　工具(T)　帮助(H)",
    "browserExhibit.slogan": "让网络，保持开放。",
    "browserExhibit.searchHint": "搜索网页或输入地址",
    "browserExhibit.disclaimer": "历史界面排版示意 · 非原始截图",

    "comments.heading": "围绕这个版本的讨论 · {count}",
    "comments.sortAria": "评论排序",
    "comments.sortOldest": "按时间正序",
    "comments.sortNewest": "按最新优先",
    "comments.replyingTo": "回复 {author}",
    "comments.cancelReply": "取消回复",
    "comments.ariaLabel": "评论内容",
    "comments.placeholder": "留下你的使用记忆，或提供可核实的资料…",
    "comments.charCount": "{current} / {max}",
    "comments.emptyError": "请输入评论内容。",
    "comments.tooLongError": "评论内容不能超过 {max} 个字符。",
    "comments.submitting": "正在发表…",
    "comments.submit": "发表评论",
    "comments.empty": "这里还很安静，来分享第一段使用记忆。",
    "comments.reply": "回复",
    "comments.delete": "删除",
    "comments.confirmDelete": "确认删除",
    "comments.cancelDelete": "取消",
    "comments.hideReplies": "收起回复",
    "comments.showReplies": "查看回复",
    "comments.noReplies": "暂无回复。",
    "comments.loadMoreReplies": "查看全部回复（还有 {remaining} 条）",
    "comments.loadingReplies": "正在加载回复…",
    "comments.loadMore": "加载更多讨论 ↓",
    "comments.loadingMore": "正在加载更多…",

    "favorite.defaultLabel": "系列",
    "favorite.saved": "★ 已收藏",
    "favorite.save": "☆ 收藏{label}",

    "createSeries.eyebrow": "SOFTWARE MUSEUM / NEW COLLECTION",
    "createSeries.editEyebrow": "SOFTWARE MUSEUM / EDIT COLLECTION",
    "createSeries.title": "创建软件系列",
    "createSeries.editTitle": "编辑软件系列",
    "createSeries.subtitle": "填写软件基本信息，创建后即可继续添加各平台版本。",
    "createSeries.editSubtitle": "修正系列名称、介绍、分类或适用平台，每次修改均保留修订记录。",
    "createSeries.backToSeries": "← 返回系列",
    "createSeries.editIconNote": "当前已保存系列图标。编辑资料时暂保留原图标。",
    "createSeries.noteLabel": "修订说明（可选）",
    "createSeries.notePlaceholder": "简要说明本次修改内容，例如：补充平台支持或校对简介（最多 200 字）",
    "createSeries.validationNote": "修订说明最多 200 字。",
    "createSeries.editFooterNote": "保存后将更新系列资料并记录本次修订。",
    "createSeries.savingChanges": "正在保存…",
    "createSeries.saveChanges": "保存修改 →",
    "createSeries.iconLabel": "系列图标",
    "createSeries.nameLabel": "系列名称 *",
    "createSeries.namePlaceholder": "输入软件正式名称",
    "createSeries.nameHint": "使用软件的正式名称，不包含版本号。",
    "createSeries.tagsLabel": "标签",
    "createSeries.tagsPlaceholder": "＋ 添加标签，例如：开源，网页浏览，互联网记忆",
    "createSeries.storyHeading": "系列介绍",
    "createSeries.descLabelDemo": "系列介绍",
    "createSeries.descLabelReal": "系列介绍（必填，最多 1000 字）",
    "createSeries.indexHeading": "分类与平台",
    "createSeries.categoryLabel": "软件分类",
    "createSeries.categoryPlaceholder": "选择软件分类",
    "createSeries.platformsLabel": "适用平台",
    "createSeries.sourcePrimary": "官网或资料来源",
    "createSeries.sourceExtra": "资料来源 {index}",
    "createSeries.sourceHint": "提供官网、历史存档或其他可核实的资料链接。",
    "createSeries.addSource": "＋ 添加另一条链接",
    "createSeries.footerNote": "填写必填项后即可创建系列。",
    "createSeries.duplicateHint": "馆藏中已有同名系列「{name}」，",
    "createSeries.duplicateLink": "前往该系列补充版本 →",
    "createSeries.saveDraft": "保存草稿",
    "createSeries.preview": "预览",
    "createSeries.submitting": "正在创建…",
    "createSeries.submit": "创建系列 →",
    "createSeries.untitled": "未命名系列",
    "createSeries.emptyStory": "还没有填写系列介绍。",
    "createSeries.validationBasic": "请填写系列名称、软件分类，并选择至少一个适用平台。",
    "createSeries.validationDesc": "请填写系列介绍，长度为 1–1000 字。",

    "versionForm.breadcrumbPrefix": "发布内容",
    "versionForm.breadcrumbEdit": "编辑版本",
    "versionForm.breadcrumbNew": "新建版本",
    "versionForm.backToVersion": "← 返回版本",
    "versionForm.switchToSeries": "切换至创建系列 ↗",
    "versionForm.myDrafts": "我的草稿",
    "versionForm.eyebrow": "ACCESSION FORM / VERSION RECORD",
    "versionForm.headingEdit": "编辑版本",
    "versionForm.headingNew": "发布版本",
    "versionForm.subtitle": "记录版本号、发布日期、界面截图与更新说明。",
    "versionForm.sec1Title": "选择系列",
    "versionForm.sec1Desc": "选择该版本所属的软件系列。",
    "versionForm.seriesRequired": "所属软件系列 *",
    "versionForm.seriesLabel": "所属软件系列",
    "versionForm.changeSeries": "更换系列 ▾",
    "versionForm.sec2Title": "版本资料",
    "versionForm.versionNumber": "版本号 *",
    "versionForm.versionPlaceholder": "例如 3.6",
    "versionForm.platformLabel": "适用平台",
    "versionForm.sec3Title": "图像资料",
    "versionForm.sec3Desc": "上传界面截图，可选填写截图说明。",
    "versionForm.versionIcon": "版本图标",
    "versionForm.inheritIcon": "沿用系列图标",
    "versionForm.uploadVersionIcon": "上传版本图标",
    "versionForm.addScreenshots": "新增截图",
    "versionForm.screenshots": "截图",
    "versionForm.captionLabel": "截图说明（可选）",
    "versionForm.captionPlaceholder": "例如：Windows 下的默认工具栏与起始页",
    "versionForm.sourceLabel": "资料来源（可选）",
    "versionForm.sourceRealNote": "资料来源请写入正文，版本图标沿用系列图标。",
    "versionForm.sec4Title": "正文",
    "versionForm.bodyPlaceholder":
      "## 版本变化\n\n记录新功能与界面的变化。\n\n## 资料来源\n\n保留可核实的资料链接。\n\n## 个人看法与待确认信息\n\n记录你的使用感受，并将个人回忆与已核实的事实区分开来。",
    "versionForm.markdownHint": "支持 Markdown · 请保留可核实的资料链接，个人看法请明确标注。",
    "versionForm.draftHintDemo": "草稿仅自己可见",
    "versionForm.bodyLimitReal": "正文最多 5000 字",
    "versionForm.noteLabel": "修订说明（可选）",
    "versionForm.notePlaceholder": "简要说明本次修改内容，例如：补充发布日期与截图（最多 200 字）",
    "versionForm.viewPublished": "查看已发布版本 →",
    "versionForm.footerDemo": "发布后支持社区共同维护，并保留贡献与修改记录。",
    "versionForm.footerReal": "发布前请核对版本资料与截图。",
    "versionForm.saving": "正在保存…",
    "versionForm.retryScreenshots": "重试剩余截图 →",
    "versionForm.saveEdits": "保存修改 →",
    "versionForm.publish": "发布版本 →",
    "versionForm.previewTitle": "版本预览",
    "versionForm.emptyBody": "正文尚未填写。",
    "versionForm.validationFields": "请选择系列，并填写版本号、有效的发布日期和平台。",
    "versionForm.validationLengths": "正文最多 5000 字，截图说明最多 500 字。",
    "versionForm.partialSavedEdit": "版本修改已保存",
    "versionForm.partialSavedCreate": "版本已创建",
    "versionForm.partialUploadError":
      "{status}，已上传 {uploaded}/{total} 张截图。{message} 请重试剩余截图。",

    "auth.modalTitle": "账号",
    "auth.asideLine1": "收集与记录软件各个版本的",
    "auth.asideLine2": "界面、资料与使用回忆。",
    "auth.afterLogin": "登录后",
    "auth.benefit1": "收藏感兴趣的系列与版本",
    "auth.benefit2": "添加版本资料与界面截图",
    "auth.benefit3": "参与补充与社区维护",
    "auth.asideFooter": "随时登录，继续记录。",
    "auth.tabsAria": "登录方式",
    "auth.tabLogin": "登录",
    "auth.tabRegister": "注册",
    "auth.username": "用户名",
    "auth.usernamePlaceholder": "2–32 位字母、数字或下划线",
    "auth.email": "邮箱地址",
    "auth.emailOptional": "邮箱地址（可选）",
    "auth.verificationCode": "邮箱验证码",
    "auth.verificationCodePlaceholder": "请输入 6 位数字验证码",
    "auth.sendCode": "获取验证码",
    "auth.sendingCode": "发送中…",
    "auth.resendCodeCountdown": "{seconds}s 后重发",
    "auth.emailInvalidForCode": "请先输入有效的邮箱地址。",
    "auth.codeInvalidFormat": "请输入 6 位数字验证码。",
    "auth.codeSent": "验证码已发送至邮箱，{minutes} 分钟内有效，请查收邮件。",
    "auth.codeSentDev": "验证码已发送（{minutes} 分钟内有效）。开发回显验证码：{code}",
    "auth.codeCooldown": "验证码发送过于频繁，请 {seconds} 秒后重试。",
    "auth.passwordSet": "设置密码",
    "auth.passwordLogin": "登录密码",
    "auth.passwordMinDemo": "至少 8 位密码",
    "auth.passwordMinReal": "4–64 个字符",
    "auth.passwordPlaceholder": "请输入你的密码",
    "auth.hidePassword": "隐藏密码",
    "auth.showPassword": "显示密码",
    "auth.rememberMe": "记住登录状态",
    "auth.forgotPassword": "忘记密码？",
    "auth.sessionDemo": "登录状态由服务器 Cookie 管理，目前有效期为 2 小时。",
    "auth.sessionReal": "使用用户名登录，登录状态有效期为 30 分钟。",
    "auth.wait": "请稍候…",
    "auth.submitLogin": "登录账号",
    "auth.submitRegister": "注册账号",
    "auth.submitReset": "申请找回密码",
    "auth.noAccount": "还没有账号？",
    "auth.hasAccount": "已有账号？",
    "auth.goRegister": "免费注册 ↗",
    "auth.goLogin": "返回登录 ↗",
    "auth.demoAccount": "演示账号：museum@example.com",
    "auth.demoPassword": "密码：museum-passphrase-2026",
    "auth.registeredDemo": "注册成功，请使用邮箱和密码登录。",
    "auth.registeredReal": "注册成功，请使用用户名和密码登录。",
    "auth.requireLoading": "正在读取账号信息…",
    "auth.requireTitle": "请先登录账号",
    "auth.requireDesc": "登录后即可收藏、投稿与管理个人档案。",

    "todayDate.aria": "今日日期：{date}",

    "datePicker.labelRequired": "发布日期 *",
    "datePicker.labelOptional": "发布日期（未知可留空）",
    "datePicker.openAria": "打开日期选择框",
    "datePicker.popoverAria": "选择发布日期",
    "datePicker.heading": "选择发布日期",
    "datePicker.today": "今天",
    "datePicker.clear": "清空",
    "datePicker.confirm": "确定",

    "imageUpload.dropMultiple": "拖放截图至此，或点击上传",
    "imageUpload.uploadIcon": "上传图标",
    "imageUpload.sizeLimit": "{formats} · 每张不超过 {maxMB} MB",
    "imageUpload.dimMultiple": "宽高不超过 8192 像素，总像素不超过 2000 万",
    "imageUpload.dimSingle": "宽高不超过 2048 像素",
    "imageUpload.errorFormat": "仅支持 {formats}，每张不超过 {maxMB} MB。",
    "imageUpload.errorRead": "图片读取失败，请重新选择。",
    "imageUpload.removeAria": "移除 {name}",

    "markdown.defaultLabel": "正文",
    "markdown.defaultPlaceholder": "介绍这款软件的用途、主要特点及发展历程…",
    "markdown.backToEdit": "返回编辑",
    "markdown.preview": "预览",
    "markdown.edit": "编辑",
    "markdown.bold": "加粗",
    "markdown.italic": "斜体",
    "markdown.heading": "标题",
    "markdown.list": "列表",
    "markdown.linkText": "链接",
    "markdown.linkTitle": "插入链接",
    "markdown.imageText": "图片",
    "markdown.imageTitle": "插入图片",
    "markdown.imageAlt": "图片说明",
    "markdown.empty": "还没有正文。",

    "modal.closeAria": "关闭弹窗",
    "select.defaultPlaceholder": "请选择",
    "multiSelect.placeholder": "选择平台，可多选",
    "multiSelect.done": "完成选择",
    "pagination.aria": "分页",
    "pagination.next": "下一页 →",

    "feedback.loading": "正在翻阅馆藏…",
    "feedback.reload": "重新加载",
    "feedback.emptyDefault": "还没有记录，留下一份新的记忆吧。",

    "drafts.eyebrow": "PRIVATE DESK / 私人工作台",
    "drafts.title": "我的草稿",
    "drafts.subtitle": "尚未入藏的记忆，留待下一次续写。草稿仅自己可见，发布后才会进入公开馆藏。",
    "drafts.newVersion": "＋ 新建版本",
    "drafts.newSeries": "创建系列",
    "drafts.tabAll": "全部草稿",
    "drafts.tabVersion": "版本草稿",
    "drafts.tabSeries": "系列草稿",
    "drafts.tabsAria": "草稿类型筛选",
    "drafts.totalCount": "共 {count} 份草稿",
    "drafts.sortedByUpdated": "按最后编辑时间 ↓",
    "drafts.empty": "暂无草稿。在创建系列或发布版本页面点击「保存草稿」，下次从这里继续。",
    "drafts.typeSeries": "系列草稿",
    "drafts.typeVersion": "版本草稿",
    "drafts.lastEdited": "最后编辑：{date}",
    "drafts.missingPrefix": "待补充：{fields}",
    "drafts.readyToPublish": "资料已齐备，可继续发布",
    "drafts.field.name": "系列名称",
    "drafts.field.description": "系列简介",
    "drafts.field.category": "软件分类",
    "drafts.field.platforms": "适用平台",
    "drafts.field.versionNumber": "版本号",
    "drafts.field.releaseDate": "发布日期",
    "drafts.field.platform": "适用平台",
    "drafts.field.icon": "版本图标",
    "drafts.field.screenshots": "界面截图",
    "drafts.continueEdit": "继续编辑 →",
    "drafts.delete": "删除草稿",
    "drafts.deleteTitle": "删除这份草稿？",
    "drafts.deleteDesc": "「{title}」删除后无法恢复。",
    "drafts.deleteSeriesDesc": "「{title}」及其下的草稿版本将一并删除且无法恢复。",
    "drafts.keep": "保留草稿",
    "drafts.confirmDelete": "确认删除",
    "drafts.untitled": "未命名草稿",
    "drafts.savedMessage": "草稿已保存，可在「我的草稿」继续编辑。",
    "drafts.saving": "正在保存草稿…",
    "drafts.notFound": "草稿不存在或已被删除。",
    "drafts.seriesNameRequired": "请先填写系列名称（1–100 字）再保存草稿。",
    "drafts.versionSeriesPlatformRequired": "保存版本草稿前请先选择所属系列和适用平台。",
    "drafts.loadMore": "加载更多草稿 ↓",
    "drafts.loadingMore": "正在加载…",
    "drafts.footerNotice": "草稿仅自己可见，发布前可反复修改。删除后无法恢复，请确认不再需要这份记录。",
    "drafts.myDraftsLink": "查看我的草稿 →",
    "drafts.screenshotsOmittedLabel": "暂无界面截图（明确标注暂缺，允许无图发布）",
    "drafts.existingScreenshots": "草稿已上传截图（{count} 张）",
    "drafts.existingIconNote": "草稿已保留初始图标；如需更换图标请重新创建系列。",
    "drafts.publishDraftSeries": "发布系列 →",
    "drafts.publishDraftVersion": "发布版本 →",

    "favorites.eyebrow": "MY FAVORITES / 我的收藏",
    "favorites.title": "我的收藏",
    "favorites.subtitle": "这里保存你收藏的软件系列与版本条目。",
    "favorites.tabsAria": "收藏类型",
    "favorites.tabSeries": "系列收藏",
    "favorites.tabVersion": "内容收藏",
    "favorites.searchAria": "搜索收藏",
    "favorites.searchPlaceholder": "⌕ 搜索收藏的软件名称、内容标题或关键词",
    "favorites.searchButton": "搜索",
    "favorites.countSeries": "已收藏 {count} 个系列",
    "favorites.countVersion": "已收藏 {count} 个条目",
    "favorites.sortAria": "收藏排序",
    "favorites.sortSaved": "按收藏时间排序",
    "favorites.sortName": "按名称排序",
    "favorites.empty": "没有匹配的收藏。",
    "favorites.browseLink": "去馆藏逛逛 →",
    "favorites.publishedOn": "{platform} · 发布于 {date}",
    "favorites.publishedPlatformOnly": "{platform} · 发布日期未知",
    "favorites.versionArchive": "版本档案",
    "favorites.lastUpdated": "最近更新 {date}",
    "favorites.clickToRemove": "再次点击取消收藏",

    "profile.eyebrow": "用户主页 / USER PROFILE",
    "profile.joinedOn": "加入于 {date}",
    "profile.editProfile": "编辑资料 ✎",
    "profile.shareProfile": "分享主页 ↗",
    "profile.viewPublicProfile": "查看公开主页 →",
    "profile.copied": "主页链接已复制。",
    "profile.copyFallback": "请复制地址：{url}",
    "profile.statContributions": "贡献修订",
    "profile.statVersions": "新增版本",
    "profile.statSeries": "创建系列",
    "profile.statSaved": "收藏条目",
    "profile.statDrafts": "草稿",
    "profile.statComments": "发表讨论",
    "profile.myEntries": "我的发布",
    "profile.publishVersion": "发布版本 ↗",
    "profile.versionBadge": "版本",
    "profile.versionArchiveSuffix": "版本档案",
    "profile.published": "已发布",
    "profile.roleCreator": "创建",
    "profile.roleEditor": "参与修订",
    "profile.editAction": "编辑",
    "profile.deleteAction": "删除",
    "profile.deleteVersionTitle": "删除这条版本记录？",
    "profile.deleteVersionDesc": "删除「{title}」将同时删除其评论、收藏、修订与截图，且无法恢复。",
    "profile.deleteSeriesTitle": "删除这个软件系列？",
    "profile.deleteSeriesDesc": "删除「{title}」后无法恢复；若系列下仍有版本，请先删除版本。",
    "profile.cancelDelete": "取消",
    "profile.confirmDelete": "确认删除",
    "profile.loadMore": "加载更多 ↓",
    "profile.loadingMore": "正在加载…",
    "profile.emptyEntries": "你还没有发布档案，从第一段软件记忆开始。",
    "profile.draftsHeading": "草稿",
    "profile.manageDrafts": "管理草稿 →",
    "profile.draftBadge": "草稿",
    "profile.emptyDrafts": "暂无草稿。",
    "profile.createdSeries": "创建的系列",
    "profile.emptySeries": "为你珍藏的软件建立一份档案。",
    "profile.createSeriesCta": "创建系列 →",
    "profile.editModalTitle": "编辑个人资料",
    "profile.avatarLabel": "个人头像",
    "profile.uploadAvatar": "上传头像",
    "profile.uploadingAvatar": "上传中…",
    "profile.removeAvatar": "移除头像",
    "profile.avatarHint": "PNG / JPG · 不超过 2 MB，宽高不超过 2048 像素",
    "profile.avatarUpdated": "头像已更新。",
    "profile.avatarRemoved": "头像已移除。",
    "profile.avatarInvalid": "请选择 PNG 或 JPG 格式且不超过 2 MB 的头像图片。",
    "profile.fieldName": "姓名",
    "profile.fieldDisplayName": "显示名（可选）",
    "profile.displayNameHint": "留空将显示用户名 @{handle}，最多 40 字",
    "profile.fieldLocation": "所在地",
    "profile.fieldWebsite": "个人网站",
    "profile.fieldBio": "个人介绍",
    "profile.bioPlaceholder": "介绍一下你关注的软件领域或收藏方向…",
    "profile.saving": "保存中…",
    "profile.save": "保存资料",
    "profile.userNotFound": "用户不存在或已停用。",

    "contributor.eyebrow": "CONTRIBUTOR FILE / 贡献者公开档案",
    "contributor.copyLink": "复制档案链接 ↗",
    "contributor.backToMyProfile": "前往我的主页 →",
    "contributor.publicContributions": "公开贡献",
    "contributor.tabVersions": "已发布版本",
    "contributor.tabSeries": "创建的系列",
    "contributor.tabComments": "参与讨论",
    "contributor.entriesHeading": "留下的版本记录 · {count}",
    "contributor.emptyEntries": "还没有公开的版本记录。",
    "contributor.seriesHeading": "创建的系列 · {count}",
    "contributor.emptySeries": "还没有公开创建的系列。",
    "contributor.emptyComments": "还没有发表过公开讨论。",
    "contributor.noticeTitle": "档案阅读须知",
    "contributor.noticeLead": "这里记录一位贡献者为馆藏留下的公开足迹。",
    "contributor.noticeSubheading": "仅展示已发布内容",
    "contributor.noticePrivacy": "草稿、私人收藏、邮箱及账户设置不会出现在公开档案中。",
    "contributor.noticeQuote": "每一份补充，都让记忆更完整。",

    "notFound.eyebrow": "404 / MISSING RECORD",
    "notFound.title": "这一页，尚未入藏。",
    "notFound.backHome": "返回首页 →",

    "ornament.setupQuote": "「欢迎使用安装向导。」",
    "ornament.setupNote": "Win95 – Win7 · Setup Wizard",
    "ornament.dialupQuote": "「正在拨号，请稍候……」",
    "ornament.accessionFooter": "SOFTWARE MUSEUM · ARCHIVE",
    "ornament.draftsNote": "未发布的草稿仅自己可见，发布前随时可继续编辑。",

    "help.eyebrow": "GUIDE & MANIFESTO / 帮助与本馆说明",
    "help.title": "关于软件时光馆",
    "help.lead":
      "软件时光馆（Software Museum）是一个面向所有人的 UGC（用户共创）平台，致力于收集、整理与怀念软件各个版本的信息、界面与使用回忆。",
    "help.callout":
      "软件在持续迭代，旧版本与老界面却常常悄然消失。我们希望把它们曾经的模样、版本沿革与陪伴过我们的故事留在这里。",
    "help.sec1Title": "为什么建立软件时光馆",
    "help.sec1P1":
      "从拨号上网时代的浏览器与即时通讯工具，到陪伴学习与工作的本地播放器、文本编辑器与操作系统，每一款软件的不同版本都承载着独特的界面审美、技术演进与集体记忆。",
    "help.sec1P2":
      "软件时光馆是一个开放的社区 UGC 档案平台：任何热爱软件历史与数字文化的人，都可以自由补充软件系列、版本节点、历史截图与个人回忆，让分散在旧硬盘、论坛与脑海中的碎片汇成可检索的时间线。",
    "help.sec1HighlightEyebrow": "ARCHIVE SCOPE / 收录范围",
    "help.sec1HighlightTitle": "本馆收录什么",
    "help.sec1HighlightBody":
      "我们收录软件各版本的公开信息、发布时间、更新亮点、界面截图、资料出处以及使用者的真实回忆；本馆不提供破解程序、盗版安装包或未经授权的二进制分发。",
    "help.sec2Title": "如何参与共创（UGC 指南）",
    "help.step1No": "STEP 01",
    "help.step1Title": "浏览与检索馆藏",
    "help.step1Desc":
      "按软件名称、用途分类、首字母或平台版本链检索馆藏，沿着时间线重访你熟悉的旧版本。",
    "help.step2No": "STEP 02",
    "help.step2Title": "创建软件系列",
    "help.step2Desc":
      "登录后可为尚未入藏的软件建立系列档案，填写正式名称、分类、适用平台、图标与简介。",
    "help.step3No": "STEP 03",
    "help.step3Title": "发布版本记录",
    "help.step3Desc":
      "在对应系列下添加具体版本，记录版本号、发布日期、适用平台、界面截图、功能变化与使用回忆。",
    "help.step4No": "STEP 04",
    "help.step4Title": "补充修订与交流",
    "help.step4Desc":
      "欢迎完善已有条目的细节与截图，把可核实的史料与个人感受区分记录，与同好一起怀念软件时光。",

    "error.network": "无法连接服务，请确认后端已启动后重试。",
    "error.401": "请先登录后再操作。",
    "error.403": "请求未被允许，请检查后端允许的站点地址。",
    "error.409": "该记录已存在。",
    "error.429": "请求过于频繁，请稍后重试。",
    "error.500": "服务暂时不可用，请确认后端已启动后重试。",
    "error.502": "无法连接后端服务，请确认后端已启动。",
    "error.generic": "请求失败，请稍后重试。",
    "error.invalidImage": "请选择 PNG 或 JPG 图片。",
    "error.unavailable": "当前操作不可用。",
  },
  en: {
    "brand.name": "Software Museum",
    "brand.enName": "Software Museum",
    "brand.monogram": "时",
    "brand.seal": "藏",
    "brand.heroTop": "Software",
    "brand.heroBottom": "Museum",
    "brand.heroSubtitle": "软件时光馆",
    "brand.eyebrow": "COMMUNITY SOFTWARE ARCHIVE",
    "brand.headerMono": "COMMUNITY SOFTWARE ARCHIVE",
    "brand.metaDescription":
      "Software Museum: a community-driven UGC platform for collecting and reminiscing about software versions, interfaces, and digital memories.",

    "nav.skipToMain": "Skip to main content",
    "nav.back": "Go back",
    "nav.help": "Help",
    "nav.helpAria": "Help and about Software Museum",
    "nav.switchLangLabel": "中文",
    "nav.switchLangAria": "Switch language to Chinese",
    "nav.switchLangTitle": "切换为中文",
    "nav.login": "Sign in",
    "nav.accountMenu": "Account menu",
    "nav.accountLabel": "ACCOUNT",
    "nav.signedIn": "Signed in",
    "nav.profile": "My Profile",
    "nav.favorites": "My Favorites",
    "nav.createSeries": "New Series",
    "nav.drafts": "My Drafts",
    "nav.logout": "Sign out",
    "nav.footerTagline": "Software Museum · Maintained by the community",
    "nav.footerHelp": "Help",
    "nav.footerContribute": "Contribute ↗",
    "nav.loadingArchive": "Browsing the archive…",

    "home.aside":
      "We do not merely preserve software binaries, but how software once opened before us: setup wizards, default wallpapers, release notes, and the memories around them.",
    "home.readGuide": "Read Help & About →",
    "home.searchPlaceholder": "Search software name, version, or platform…",
    "home.browseAll": "Browse All Series",
    "home.indexTitle": "Collection Index",
    "home.indexEyebrow": "CLIPPINGS / INDEX OF COLLECTION",
    "home.indexMeta": "{count} {count|clipping|clippings} · Sorted by recently updated",
    "home.empty": "No series archived yet. Sign in to create the first collection.",
    "home.versionsCount": "{count} {count|version|versions}",
    "home.enterSeries": "Explore series →",

    "search.eyebrow": "SEARCH",
    "search.ariaLabel": "Search archive",
    "search.defaultPlaceholder": "Search software series or keywords…",
    "search.example": "e.g. Firefox / Winamp",
    "search.submitAria": "Search",

    "seriesList.eyebrow": "COLLECTION INDEX / ALL SOFTWARE SERIES",
    "seriesList.title": "Browse All Series",
    "seriesList.subtitle":
      "Browse by name, category, or initial letter to explore each software's version history.",
    "seriesList.letterAria": "Filter by initial letter",
    "seriesList.letterAll": "All",
    "seriesList.browseByCategory": "By Category",
    "seriesList.categoriesEyebrow": "CATEGORIES",
    "seriesList.aboutSeriesTitle": "About Series",
    "seriesList.aboutSeriesBody":
      "All platform versions and screenshots of the same software are grouped in one series.",
    "seriesList.createSeries": "Create Series ↗",
    "seriesList.sortAria": "Sort series",
    "seriesList.sortRecent": "Recently updated",
    "seriesList.sortName": "Sort by name",
    "seriesList.empty": "No matching series found. Try another keyword or category.",
    "seriesList.entriesCount": "{count} {count|version|versions}",
    "seriesList.viewSeries": "View series ↗",

    "seriesDetail.breadcrumbRoot": "Collection Index",
    "seriesDetail.addVersion": "+ Add Version",
    "seriesDetail.overviewHeading": "Series Overview",
    "seriesDetail.catalogCardTitle": "CATALOG CARD",
    "seriesDetail.catalogYears": "Span",
    "seriesDetail.catalogPlatforms": "Platforms",
    "seriesDetail.catalogUpdated": "Updated",
    "seriesDetail.timelineTitle": "Version Timeline",
    "seriesDetail.findVersion": "Find Version",
    "seriesDetail.findPlaceholder": "Enter version or year, e.g. 3.6, 2010",
    "seriesDetail.platformFilter": "Platform",
    "seriesDetail.platformNotice":
      "Showing the {platform} version chain. Switch platforms to view versions for other platforms.",
    "seriesDetail.chainStats": "{total} {total|version|versions} · Showing {shown}",
    "seriesDetail.emptyVersions":
      "No matching versions archived yet. Click Add Version above to contribute.",
    "seriesDetail.releaseTime": "Released: {date}",
    "seriesDetail.dateTbd": "Date TBD",
    "seriesDetail.collapseChain": "Collapse chain ↑",
    "seriesDetail.expandChain": "View full {platform} chain →",
    "seriesDetail.editButton": "Edit Series",
    "seriesDetail.deleteButton": "Delete Series",
    "seriesDetail.contributorsDesc": "Series title, overview, category, and platform curation",
    "seriesDetail.revisionField.name": "Series Name",
    "seriesDetail.revisionField.description": "Series Overview",
    "seriesDetail.revisionField.category": "Category",
    "seriesDetail.revisionField.platforms": "Platforms",
    "seriesDetail.revisionField.status": "Status",

    "versionDetail.eyebrow": "VERSION RECORD / NO. {id}",
    "versionDetail.releasedPrefix": "Released {date} / ",
    "versionDetail.favoriteLabel": "entry",
    "versionDetail.editButton": "Edit Version",
    "versionDetail.deleteButton": "Delete Version",
    "versionDetail.backToSeries": "← Series: {name}",
    "versionDetail.interfacesHeading": "Screenshots",
    "versionDetail.zoomScreenshot": "Enlarge screenshot {index}",
    "versionDetail.figureCaption": "Fig. 01 · {caption}",
    "versionDetail.sourceLabel": "Reference: ",
    "versionDetail.contributeButton": "+ Enrich or Correct Record",
    "versionDetail.traceableNote":
      "Every edit preserves revision history and contributor attribution.",
    "versionDetail.infoBadge": "02",
    "versionDetail.infoHeading": "Version Info",
    "versionDetail.defaultScreenshotName": "Version screenshot",
    "versionDetail.lastUpdated": "Last updated",
    "versionDetail.contributorsHeading": "Contributors",
    "versionDetail.contributorsHeadingCount": "Contributors · {count}",
    "versionDetail.contributorsSample": "Lin Jian · Chen Mo · Retro PC Collector",
    "versionDetail.contributorsDesc": "Screenshots, date verification, and release notes",
    "versionDetail.contributorsEmpty": "No contributors recorded yet.",
    "versionDetail.contributorEdits": "{count} {count|edit|edits}",
    "versionDetail.contributorLastEdited": "Last edited {date}",
    "versionDetail.viewContributors": "View all contributors →",
    "versionDetail.revisionsNote": "Every revision is preserved in history",
    "versionDetail.viewRevisions": "View revision history ↗",
    "versionDetail.adjacentVersions": "ADJACENT VERSIONS / {platform}",
    "versionDetail.modalRevisions": "Revision History",
    "versionDetail.loadingRecord": "Loading record…",
    "versionDetail.revisionSummary": "{date} · {author} · View previous text",
    "versionDetail.revisionNoSummary": "Rev #{no} · {date} · {author}",
    "versionDetail.revisionField.versionNumber": "Version Number",
    "versionDetail.revisionField.platform": "Platform",
    "versionDetail.revisionField.releaseDate": "Release Date",
    "versionDetail.revisionField.description": "Description",
    "versionDetail.revisionField.status": "Status",
    "versionDetail.revisionField.numberStatus": "Number Status",
    "versionDetail.revisionField.numberText": "Number Range",
    "versionDetail.revisionField.dateStatus": "Date Status",
    "versionDetail.revisionField.releaseDateText": "Date Range",
    "versionDetail.revisionField.iconChoice": "Icon Choice",
    "versionDetail.revisionField.screenshotsOmitted": "Screenshots Omitted",
    "versionDetail.revisionAdded": "Set to: {value}",
    "versionDetail.revisionCleared": "Cleared (was: {value})",
    "versionDetail.revisionChanged": "{oldValue} → {newValue}",
    "versionDetail.noRevisions":
      "No revisions yet. After saving an edit, revision records appear here.",

    "browserExhibit.ariaLabel": "Firefox historical interface mockup, not an original screenshot",
    "browserExhibit.windowTitle": "Mozilla Firefox — Start Page",
    "browserExhibit.menuBar": "File(F)  Edit(E)  View(V)  History(S)  Bookmarks(B)  Tools(T)  Help(H)",
    "browserExhibit.slogan": "Keep the web open.",
    "browserExhibit.searchHint": "Search the web or enter an address",
    "browserExhibit.disclaimer": "Historical interface schematic · Not an original screenshot",

    "comments.heading": "Discussion on This Version · {count}",
    "comments.sortAria": "Sort comments",
    "comments.sortOldest": "Oldest first",
    "comments.sortNewest": "Newest first",
    "comments.replyingTo": "Replying to {author}",
    "comments.cancelReply": "Cancel reply",
    "comments.ariaLabel": "Comment",
    "comments.placeholder": "Share your memories of this version or verifiable references…",
    "comments.charCount": "{current} / {max}",
    "comments.emptyError": "Please enter a comment.",
    "comments.tooLongError": "Comment must be at most {max} characters.",
    "comments.submitting": "Posting…",
    "comments.submit": "Post Comment",
    "comments.empty": "Quiet here so far — share the first memory of this version.",
    "comments.reply": "Reply",
    "comments.delete": "Delete",
    "comments.confirmDelete": "Confirm delete",
    "comments.cancelDelete": "Cancel",
    "comments.hideReplies": "Hide replies",
    "comments.showReplies": "View replies",
    "comments.noReplies": "No replies yet.",
    "comments.loadMoreReplies": "View all replies ({remaining} more)",
    "comments.loadingReplies": "Loading replies…",
    "comments.loadMore": "Load more discussion ↓",
    "comments.loadingMore": "Loading more…",

    "favorite.defaultLabel": "series",
    "favorite.saved": "★ Saved",
    "favorite.save": "☆ Save {label}",

    "createSeries.eyebrow": "SOFTWARE MUSEUM / NEW COLLECTION",
    "createSeries.editEyebrow": "SOFTWARE MUSEUM / EDIT COLLECTION",
    "createSeries.title": "Create Software Series",
    "createSeries.editTitle": "Edit Software Series",
    "createSeries.subtitle": "Enter basic software details, then add versions by platform.",
    "createSeries.editSubtitle":
      "Update series name, overview, category, or platforms. Every edit is preserved in revision history.",
    "createSeries.backToSeries": "← Back to Series",
    "createSeries.editIconNote": "The current series icon is preserved while editing series details.",
    "createSeries.noteLabel": "Revision Note (optional)",
    "createSeries.notePlaceholder":
      "Briefly describe your changes, e.g. added Linux platform or corrected overview (up to 200 chars)",
    "createSeries.validationNote": "Revision note must be at most 200 characters.",
    "createSeries.editFooterNote": "Saving updates this series and records your revision.",
    "createSeries.savingChanges": "Saving…",
    "createSeries.saveChanges": "Save Changes →",
    "createSeries.iconLabel": "Series Icon",
    "createSeries.nameLabel": "Series Name *",
    "createSeries.namePlaceholder": "Enter the official software name",
    "createSeries.nameHint": "Use the official software name without version numbers.",
    "createSeries.tagsLabel": "Tags",
    "createSeries.tagsPlaceholder": "+ Add tags, e.g. open source, browser, web history",
    "createSeries.storyHeading": "Series Description",
    "createSeries.descLabelDemo": "Series Description",
    "createSeries.descLabelReal": "Series Description (required, up to 1000 chars)",
    "createSeries.indexHeading": "Category & Platforms",
    "createSeries.categoryLabel": "Category",
    "createSeries.categoryPlaceholder": "Select a category",
    "createSeries.platformsLabel": "Platforms",
    "createSeries.sourcePrimary": "Official Site or Reference",
    "createSeries.sourceExtra": "Reference {index}",
    "createSeries.sourceHint": "Provide an official website, archive link, or verifiable reference.",
    "createSeries.addSource": "+ Add another link",
    "createSeries.footerNote": "Complete the required fields to create this series.",
    "createSeries.duplicateHint": "A series named \"{name}\" already exists in the collection.",
    "createSeries.duplicateLink": "Add a version to that series →",
    "createSeries.saveDraft": "Save Draft",
    "createSeries.preview": "Preview",
    "createSeries.submitting": "Creating…",
    "createSeries.submit": "Create Series →",
    "createSeries.untitled": "Untitled Series",
    "createSeries.emptyStory": "No description written yet.",
    "createSeries.validationBasic":
      "Please enter a series name, choose a category, and select at least one platform.",
    "createSeries.validationDesc": "Please enter a series description between 1 and 1000 characters.",

    "versionForm.breadcrumbPrefix": "Publish",
    "versionForm.breadcrumbEdit": "Edit Version",
    "versionForm.breadcrumbNew": "New Version",
    "versionForm.backToVersion": "← Back to Version",
    "versionForm.switchToSeries": "Create Series Instead ↗",
    "versionForm.myDrafts": "My Drafts",
    "versionForm.eyebrow": "ACCESSION FORM / VERSION RECORD",
    "versionForm.headingEdit": "Edit Version",
    "versionForm.headingNew": "Publish Version",
    "versionForm.subtitle": "Record version number, release date, screenshots, and release notes.",
    "versionForm.sec1Title": "Select Series",
    "versionForm.sec1Desc": "Choose the software series this version belongs to.",
    "versionForm.seriesRequired": "Software Series *",
    "versionForm.seriesLabel": "Software Series",
    "versionForm.changeSeries": "Change Series ▾",
    "versionForm.sec2Title": "Version Metadata",
    "versionForm.versionNumber": "Version Number *",
    "versionForm.versionPlaceholder": "e.g. 3.6",
    "versionForm.platformLabel": "Platform",
    "versionForm.sec3Title": "Visual Archive",
    "versionForm.sec3Desc": "Upload screenshots with an optional caption.",
    "versionForm.versionIcon": "Version Icon",
    "versionForm.inheritIcon": "Inherits series icon",
    "versionForm.uploadVersionIcon": "Upload version icon",
    "versionForm.addScreenshots": "Add Screenshots",
    "versionForm.screenshots": "Screenshots",
    "versionForm.captionLabel": "Screenshot Caption (optional)",
    "versionForm.captionPlaceholder": "e.g. Default toolbar and start page on Windows",
    "versionForm.sourceLabel": "Reference URL (optional)",
    "versionForm.sourceRealNote":
      "Include references in the body text; version icons inherit the series icon.",
    "versionForm.sec4Title": "Body",
    "versionForm.bodyPlaceholder":
      "## What Changed\n\nDocument notable features and UI changes.\n\n## References\n\nInclude verifiable links or release notes.\n\n## Personal Memories & Open Questions\n\nShare your experience and clearly separate personal memories from verified facts.",
    "versionForm.markdownHint":
      "Markdown supported · Cite verifiable sources and label personal impressions clearly.",
    "versionForm.draftHintDemo": "Drafts are visible only to you",
    "versionForm.bodyLimitReal": "Up to 5000 characters",
    "versionForm.noteLabel": "Revision Note (optional)",
    "versionForm.notePlaceholder": "Briefly describe your edit, e.g. added release date and screenshot (max 200 chars)",
    "versionForm.viewPublished": "View published version →",
    "versionForm.footerDemo":
      "Published entries are open to community improvements with revision tracking.",
    "versionForm.footerReal": "Please verify version details and screenshots before publishing.",
    "versionForm.saving": "Saving…",
    "versionForm.retryScreenshots": "Retry Remaining Screenshots →",
    "versionForm.saveEdits": "Save Changes →",
    "versionForm.publish": "Publish Version →",
    "versionForm.previewTitle": "Version Preview",
    "versionForm.emptyBody": "No body text written yet.",
    "versionForm.validationFields":
      "Please select a series and provide a version number, valid release date, and platform.",
    "versionForm.validationLengths":
      "Body must be at most 5000 characters and caption at most 500 characters.",
    "versionForm.partialSavedEdit": "Version changes saved",
    "versionForm.partialSavedCreate": "Version created",
    "versionForm.partialUploadError":
      "{status}, uploaded {uploaded}/{total} screenshots. {message} Please retry remaining screenshots.",

    "auth.modalTitle": "Account",
    "auth.asideLine1": "Collect and document interfaces,",
    "auth.asideLine2": "release info, and version memories.",
    "auth.afterLogin": "Once signed in",
    "auth.benefit1": "Save favorite series & versions",
    "auth.benefit2": "Add version records & screenshots",
    "auth.benefit3": "Collaborate on the archive",
    "auth.asideFooter": "Sign in anytime to continue archiving.",
    "auth.tabsAria": "Authentication mode",
    "auth.tabLogin": "Sign in",
    "auth.tabRegister": "Register",
    "auth.username": "Username",
    "auth.usernamePlaceholder": "2–32 letters, numbers, or underscores",
    "auth.email": "Email Address",
    "auth.emailOptional": "Email Address (optional)",
    "auth.verificationCode": "Email Verification Code",
    "auth.verificationCodePlaceholder": "Enter 6-digit code",
    "auth.sendCode": "Send Code",
    "auth.sendingCode": "Sending…",
    "auth.resendCodeCountdown": "Resend in {seconds}s",
    "auth.emailInvalidForCode": "Please enter a valid email address first.",
    "auth.codeInvalidFormat": "Please enter a 6-digit verification code.",
    "auth.codeSent": "Verification code sent. Valid for {minutes} minutes — please check your inbox.",
    "auth.codeSentDev": "Verification code sent (valid for {minutes} min). Dev code: {code}",
    "auth.codeCooldown": "Too many code requests. Please retry in {seconds} seconds.",
    "auth.passwordSet": "Create Password",
    "auth.passwordLogin": "Password",
    "auth.passwordMinDemo": "At least 8 characters",
    "auth.passwordMinReal": "4–64 characters",
    "auth.passwordPlaceholder": "Enter your password",
    "auth.hidePassword": "Hide password",
    "auth.showPassword": "Show password",
    "auth.rememberMe": "Keep me signed in",
    "auth.forgotPassword": "Forgot password?",
    "auth.sessionDemo": "Session is managed by a server cookie valid for 2 hours.",
    "auth.sessionReal": "Sign in with your username; session lasts 30 minutes.",
    "auth.wait": "Please wait…",
    "auth.submitLogin": "Sign in",
    "auth.submitRegister": "Create Account",
    "auth.submitReset": "Request Password Reset",
    "auth.noAccount": "Don't have an account?",
    "auth.hasAccount": "Already have an account?",
    "auth.goRegister": "Register free ↗",
    "auth.goLogin": "Back to sign in ↗",
    "auth.demoAccount": "Demo email: museum@example.com",
    "auth.demoPassword": "Password: museum-passphrase-2026",
    "auth.registeredDemo": "Registration successful. Please sign in with your email and password.",
    "auth.registeredReal":
      "Registration successful. Please sign in with your username and password.",
    "auth.requireLoading": "Checking account status…",
    "auth.requireTitle": "Please Sign In First",
    "auth.requireDesc": "Sign in to bookmark items, contribute versions, and manage your archive.",

    "todayDate.aria": "Today's date: {date}",

    "datePicker.labelRequired": "Release Date *",
    "datePicker.labelOptional": "Release Date (optional if unknown)",
    "datePicker.openAria": "Open calendar picker",
    "datePicker.popoverAria": "Select release date",
    "datePicker.heading": "Select Release Date",
    "datePicker.today": "Today",
    "datePicker.clear": "Clear",
    "datePicker.confirm": "Confirm",

    "imageUpload.dropMultiple": "Drop screenshots here, or click to upload",
    "imageUpload.uploadIcon": "Upload icon",
    "imageUpload.sizeLimit": "{formats} · Up to {maxMB} MB each",
    "imageUpload.dimMultiple": "Max 8192px per side, 20M pixels total",
    "imageUpload.dimSingle": "Max 2048px per side",
    "imageUpload.errorFormat": "Only {formats} files up to {maxMB} MB are supported.",
    "imageUpload.errorRead": "Failed to read image. Please try again.",
    "imageUpload.removeAria": "Remove {name}",

    "markdown.defaultLabel": "Body",
    "markdown.defaultPlaceholder":
      "Describe what this software does, its key features, and its history…",
    "markdown.backToEdit": "Back to edit",
    "markdown.preview": "Preview",
    "markdown.edit": "Edit",
    "markdown.bold": "Bold",
    "markdown.italic": "Italic",
    "markdown.heading": "Heading",
    "markdown.list": "List",
    "markdown.linkText": "Link",
    "markdown.linkTitle": "Insert link",
    "markdown.imageText": "Image",
    "markdown.imageTitle": "Insert image",
    "markdown.imageAlt": "Image caption",
    "markdown.empty": "Nothing written yet.",

    "modal.closeAria": "Close dialog",
    "select.defaultPlaceholder": "Select an option",
    "multiSelect.placeholder": "Select platforms (multiple)",
    "multiSelect.done": "Done",
    "pagination.aria": "Pagination",
    "pagination.next": "Next →",

    "feedback.loading": "Browsing the archive…",
    "feedback.reload": "Retry",
    "feedback.emptyDefault": "No records yet — leave a new memory.",

    "drafts.eyebrow": "PRIVATE DESK / MY DRAFTS",
    "drafts.title": "My Drafts",
    "drafts.subtitle": "Unpublished memories waiting to be continued. Drafts are visible only to you until published.",
    "drafts.newVersion": "+ New Version",
    "drafts.newSeries": "Create Series",
    "drafts.tabAll": "All Drafts",
    "drafts.tabVersion": "Version Drafts",
    "drafts.tabSeries": "Series Drafts",
    "drafts.tabsAria": "Filter draft type",
    "drafts.totalCount": "{count} {count|draft|drafts}",
    "drafts.sortedByUpdated": "Sorted by last edited ↓",
    "drafts.empty": 'No drafts yet. Click "Save Draft" while creating a series or version to resume later.',
    "drafts.typeSeries": "SERIES DRAFT",
    "drafts.typeVersion": "VERSION DRAFT",
    "drafts.lastEdited": "Last edited: {date}",
    "drafts.missingPrefix": "Missing: {fields}",
    "drafts.readyToPublish": "Ready to publish",
    "drafts.field.name": "Series Name",
    "drafts.field.description": "Description",
    "drafts.field.category": "Category",
    "drafts.field.platforms": "Platforms",
    "drafts.field.versionNumber": "Version Number",
    "drafts.field.releaseDate": "Release Date",
    "drafts.field.platform": "Platform",
    "drafts.field.icon": "Version Icon",
    "drafts.field.screenshots": "Screenshots",
    "drafts.continueEdit": "Continue editing →",
    "drafts.delete": "Delete Draft",
    "drafts.deleteTitle": "Delete this draft?",
    "drafts.deleteDesc": '"{title}" cannot be recovered once deleted.',
    "drafts.deleteSeriesDesc": '"{title}" and any draft versions under it will be permanently deleted.',
    "drafts.keep": "Keep Draft",
    "drafts.confirmDelete": "Confirm Delete",
    "drafts.untitled": "Untitled Draft",
    "drafts.savedMessage": 'Draft saved. You can resume it anytime in "My Drafts".',
    "drafts.saving": "Saving draft…",
    "drafts.notFound": "Draft not found or already deleted.",
    "drafts.seriesNameRequired": "Please enter a series name (1–100 chars) before saving a draft.",
    "drafts.versionSeriesPlatformRequired": "Please select a series and platform before saving a version draft.",
    "drafts.loadMore": "Load more drafts ↓",
    "drafts.loadingMore": "Loading…",
    "drafts.footerNotice": "Drafts are visible only to you and can be updated anytime before publishing. Deletion cannot be undone.",
    "drafts.myDraftsLink": "Open My Drafts →",
    "drafts.screenshotsOmittedLabel": "No screenshots available right now (explicitly mark as omitted to publish)",
    "drafts.existingScreenshots": "Uploaded draft screenshots ({count})",
    "drafts.existingIconNote": "The initial icon uploaded with this draft is preserved.",
    "drafts.publishDraftSeries": "Publish Series →",
    "drafts.publishDraftVersion": "Publish Version →",

    "favorites.eyebrow": "MY FAVORITES",
    "favorites.title": "My Favorites",
    "favorites.subtitle": "Saved software series and version records.",
    "favorites.tabsAria": "Favorite type",
    "favorites.tabSeries": "Series",
    "favorites.tabVersion": "Entries",
    "favorites.searchAria": "Search favorites",
    "favorites.searchPlaceholder": "⌕ Search saved software names, versions, or keywords",
    "favorites.searchButton": "Search",
    "favorites.countSeries": "{count} saved series",
    "favorites.countVersion": "{count} saved {count|entry|entries}",
    "favorites.sortAria": "Sort favorites",
    "favorites.sortSaved": "Sort by saved time",
    "favorites.sortName": "Sort by name",
    "favorites.empty": "No matching favorites.",
    "favorites.browseLink": "Explore the museum →",
    "favorites.publishedOn": "{platform} · Released {date}",
    "favorites.publishedPlatformOnly": "{platform} · Release date unknown",
    "favorites.versionArchive": "Version Archive",
    "favorites.lastUpdated": "Updated {date}",
    "favorites.clickToRemove": "Click again to unsave",

    "profile.eyebrow": "USER PROFILE",
    "profile.joinedOn": "Joined {date}",
    "profile.editProfile": "Edit Profile ✎",
    "profile.shareProfile": "Share Profile ↗",
    "profile.viewPublicProfile": "View Public Profile →",
    "profile.copied": "Profile link copied.",
    "profile.copyFallback": "Copy link: {url}",
    "profile.statContributions": "Edits",
    "profile.statVersions": "Versions",
    "profile.statSeries": "Series",
    "profile.statSaved": "Saved",
    "profile.statDrafts": "Drafts",
    "profile.statComments": "Comments",
    "profile.myEntries": "My Entries",
    "profile.publishVersion": "Publish Version ↗",
    "profile.versionBadge": "VERSION",
    "profile.versionArchiveSuffix": "Version Record",
    "profile.published": "Published",
    "profile.roleCreator": "Created",
    "profile.roleEditor": "Edited",
    "profile.editAction": "Edit",
    "profile.deleteAction": "Delete",
    "profile.deleteVersionTitle": "Delete this version record?",
    "profile.deleteVersionDesc":
      'Deleting "{title}" will also remove its comments, favorites, revisions, and screenshots permanently.',
    "profile.deleteSeriesTitle": "Delete this software series?",
    "profile.deleteSeriesDesc":
      'Deleting "{title}" cannot be undone. If versions remain under this series, delete them first.',
    "profile.cancelDelete": "Cancel",
    "profile.confirmDelete": "Confirm Delete",
    "profile.loadMore": "Load more ↓",
    "profile.loadingMore": "Loading…",
    "profile.emptyEntries": "You haven't published any entries yet. Start with your first memory.",
    "profile.draftsHeading": "Drafts",
    "profile.manageDrafts": "Manage drafts →",
    "profile.draftBadge": "DRAFT",
    "profile.emptyDrafts": "No drafts yet.",
    "profile.createdSeries": "Created Series",
    "profile.emptySeries": "Create an archive for a piece of software you cherish.",
    "profile.createSeriesCta": "Create Series →",
    "profile.editModalTitle": "Edit Profile",
    "profile.avatarLabel": "Avatar",
    "profile.uploadAvatar": "Upload Avatar",
    "profile.uploadingAvatar": "Uploading…",
    "profile.removeAvatar": "Remove Avatar",
    "profile.avatarHint": "PNG / JPG · Up to 2 MB, max 2048px per side",
    "profile.avatarUpdated": "Avatar updated.",
    "profile.avatarRemoved": "Avatar removed.",
    "profile.avatarInvalid": "Please choose a PNG or JPG image up to 2 MB.",
    "profile.fieldName": "Display Name",
    "profile.fieldDisplayName": "Display Name (optional)",
    "profile.displayNameHint": "Leave blank to show @{handle} (max 40 chars)",
    "profile.fieldLocation": "Location",
    "profile.fieldWebsite": "Website",
    "profile.fieldBio": "Bio",
    "profile.bioPlaceholder": "Share the software eras or archives you care about…",
    "profile.saving": "Saving…",
    "profile.save": "Save Profile",
    "profile.userNotFound": "User not found or disabled.",

    "contributor.eyebrow": "CONTRIBUTOR FILE / PUBLIC ARCHIVE",
    "contributor.copyLink": "Copy Profile Link ↗",
    "contributor.backToMyProfile": "Go to My Profile →",
    "contributor.publicContributions": "Public Contributions",
    "contributor.tabVersions": "Published Versions",
    "contributor.tabSeries": "Created Series",
    "contributor.tabComments": "Comments",
    "contributor.entriesHeading": "Version Records · {count}",
    "contributor.emptyEntries": "No public version records yet.",
    "contributor.seriesHeading": "Created Series · {count}",
    "contributor.emptySeries": "No public series created yet.",
    "contributor.emptyComments": "No public comments posted yet.",
    "contributor.noticeTitle": "Archive Reading Notes",
    "contributor.noticeLead": "This page documents a contributor's public footprint in the museum.",
    "contributor.noticeSubheading": "Published records only",
    "contributor.noticePrivacy":
      "Drafts, private favorites, email addresses, and account settings never appear here.",
    "contributor.noticeQuote": "Every addition makes digital memory more complete.",

    "notFound.eyebrow": "404 / MISSING RECORD",
    "notFound.title": "This page has not been archived yet.",
    "notFound.backHome": "Back to Home →",

    "ornament.setupQuote": "“Welcome to the Setup Wizard.”",
    "ornament.setupNote": "Win95 – Win7 · Setup Wizard",
    "ornament.dialupQuote": "“Dialing, please wait…”",
    "ornament.accessionFooter": "SOFTWARE MUSEUM · ARCHIVE",
    "ornament.draftsNote": "Saved privately until you choose to publish.",

    "help.eyebrow": "GUIDE & MANIFESTO / ABOUT SOFTWARE MUSEUM",
    "help.title": "Help & About",
    "help.lead":
      "Software Museum is an open UGC (user-generated content) platform dedicated to collecting, organizing, and reminiscing about the information, interfaces, and memories of every software version.",
    "help.callout":
      "Software keeps updating while classic versions and interfaces quietly fade away. We preserve how they looked, how they evolved, and the stories people shared around them.",
    "help.sec1Title": "Why Software Museum Exists",
    "help.sec1P1":
      "From dial-up era web browsers and instant messengers to beloved local music players, text editors, and operating systems, every software version captures a distinct moment of interface craft, technical evolution, and shared memory.",
    "help.sec1P2":
      "Software Museum is a community-built UGC platform: anyone passionate about software history and digital nostalgia can contribute software series, version timelines, historical screenshots, and personal reflections — turning scattered memories into a searchable living archive.",
    "help.sec1HighlightEyebrow": "ARCHIVE SCOPE",
    "help.sec1HighlightTitle": "What We Collect",
    "help.sec1HighlightBody":
      "We archive public version metadata, release dates, changelogs, preserved UI screenshots, verifiable citations, and real user memories. We do not host cracked software, pirated installers, or unauthorized binary downloads.",
    "help.sec2Title": "How to Contribute (UGC Guide)",
    "help.step1No": "STEP 01",
    "help.step1Title": "Browse & Search",
    "help.step1Desc":
      "Explore collections by software name, category, A–Z index, or platform version chains to revisit familiar releases.",
    "help.step2No": "STEP 02",
    "help.step2Title": "Create a Software Series",
    "help.step2Desc":
      "Sign in to register software not yet in the museum with its official name, category, platforms, icon, and introduction.",
    "help.step3No": "STEP 03",
    "help.step3Title": "Publish a Version Record",
    "help.step3Desc":
      "Add specific versions under a series with version numbers, release dates, platforms, screenshots, notable changes, and memories.",
    "help.step4No": "STEP 04",
    "help.step4Title": "Enrich, Revise & Discuss",
    "help.step4Desc":
      "Supplement existing entries with details or screenshots, distinguish verified facts from personal memories, and reminisce together.",

    "error.network": "Unable to reach the server. Please verify the backend is running and retry.",
    "error.401": "Please sign in first.",
    "error.403": "Request rejected. Please check allowed origin settings on the backend.",
    "error.409": "This record already exists.",
    "error.429": "Too many requests. Please try again later.",
    "error.500": "Service temporarily unavailable. Please verify the backend is running.",
    "error.502": "Cannot connect to backend service. Please verify it is running.",
    "error.generic": "Request failed. Please try again.",
    "error.invalidImage": "Please select a PNG or JPG image.",
    "error.unavailable": "This action is currently unavailable.",
  },
};

export function translate(locale, key, params = {}) {
  const dict = dictionaries[normalizeLocale(locale)] || dictionaries.zh;
  const template = dict[key] ?? dictionaries.zh[key] ?? key;
  return template.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (match, token, singular, plural) => {
    if (params[token] === undefined) return match;
    if (singular !== undefined && plural !== undefined) {
      return Number(params[token]) === 1 ? singular : plural;
    }
    return String(params[token]);
  });
}

const categoryEnMap = {
  全部系列: "All Series",
  网络浏览: "Web Browsers",
  影音播放: "Media Players",
  即时通讯: "Instant Messaging",
  图形设计: "Graphics & Design",
  系统工具: "System Utilities",
  开发工具: "Developer Tools",
  其他: "Other",
};

const platformEnMap = {
  其他: "Other",
};

const yearsEnMap = {
  年代待补充: "Year TBD",
  新入藏: "New Entry",
};

export function translateCategory(locale, category) {
  if (normalizeLocale(locale) !== "en") return category;
  return categoryEnMap[category] || category;
}

export function translatePlatform(locale, platform) {
  if (normalizeLocale(locale) !== "en") return platform;
  return platformEnMap[platform] || platform;
}

export function translateYears(locale, years) {
  if (normalizeLocale(locale) !== "en") return years;
  return yearsEnMap[years] || years;
}

const demoSeriesEn = {
  firefox: {
    zhDesc: "从 Phoenix 到 Firefox，记录开放网络的界面与变迁。",
    enDesc: "From Phoenix to Firefox — documenting the interfaces and evolution of the open web.",
  },
  winamp: {
    zhDesc: "皮肤、播放列表与跳动的频谱，一代人的桌面音乐播放器。",
    enDesc: "Skins, playlists, and bouncing spectrum bars — a generation's desktop music player.",
  },
  ie: {
    zhDesc: "蓝色字母背后的网络时代，整理历代浏览器与使用记忆。",
    enDesc: "The web era behind the blue 'e' — chronicling classic browsers and memories.",
  },
  msn: {
    zhDesc: "提示音、状态栏与联系人列表，那些曾经在线的日子。",
    enDesc: "Nudges, status messages, and buddy lists from the days we were always online.",
  },
  photoshop: {
    zhDesc: "从像素到图层，回看数字图像工具的演进。",
    enDesc: "From pixels to layers — tracing the evolution of digital image editing.",
  },
  vlc: {
    zhDesc: "一枚橙色路锥，打开无数种声音与画面。",
    enDesc: "One orange traffic cone opening countless sounds and videos.",
  },
  "7zip": {
    zhDesc: "小巧的压缩工具，封存文件，也封存桌面记忆。",
    enDesc: "A compact archiver preserving both compressed files and desktop memories.",
  },
  notepad: {
    zhDesc: "在文本与代码之间，寻找熟悉的编辑器窗口。",
    enDesc: "Between plain text and source code, finding a familiar editor window.",
  },
  qq: {
    zhDesc: "从 OICQ 到 NT 架构，二十余年里最熟悉的那声敲门。",
    enDesc: "From OICQ to NT architecture — the most familiar knock across two decades.",
  },
  ttplayer: {
    zhName: "千千静听",
    enName: "TTPlayer",
    zhDesc: "本地播放器的黄金年代，歌词窗与均衡器。",
    enDesc: "The golden era of local music players: floating lyrics windows and equalizers.",
  },
  "old-ime": {
    zhName: "旧时输入法",
    enName: "Classic Input Methods",
    zhDesc: "收集那些熟悉的界面与使用记忆。",
    enDesc: "Collecting familiar interfaces and everyday memories.",
  },
  macos9: {
    zhName: "Mac OS 9 界面档案",
    enName: "Mac OS 9 UI Archive",
    zhDesc: "收集那些熟悉的界面与使用记忆。",
    enDesc: "Collecting familiar interfaces and everyday memories.",
  },
  netcafe: {
    zhName: "网吧软件合集",
    enName: "Cybercafe Classics",
    zhDesc: "收集那些熟悉的界面与使用记忆。",
    enDesc: "Collecting familiar interfaces and everyday memories.",
  },
};

const demoFirefox36ZhBody =
  "## 一个更轻快的日常入口\n\n### 版本变化\n\nFirefox 3.6 基于 Gecko 1.9.2，引入轻量主题 Personas，改进 JavaScript 性能与启动速度，并增加对部分 HTML5 能力的支持。熟悉的菜单栏和地址栏仍然保留，界面的变化更多发生在细节里。\n\n### 当时的使用体验\n\n轻量主题让浏览器第一次像桌面壁纸一样容易更换。这份档案同时记录发布资料与贡献者的个人回忆；个人看法不等同于官方结论。\n\n> 待确认 / 需要更多证据\n>\n> 简体中文首发包的精确编译时间仍待核对。如保存有安装包、原始截图或媒体报道，欢迎补充资料。\n\n### 资料出处\n\n[Mozilla · Firefox 3.6 Release Notes](https://www.mozilla.org/en-US/firefox/3.6/releasenotes/)";

const demoFirefox36EnBody =
  "## A Lighter Daily Gateway\n\n### What Changed\n\nBuilt on Gecko 1.9.2, Firefox 3.6 introduced lightweight Personas themes, improved JavaScript and startup performance, and expanded HTML5 support. The familiar menu bar and location bar remained intact while refinements happened in the details.\n\n### Everyday Experience\n\nPersonas made customizing a browser feel as effortless as changing desktop wallpaper. This entry records both release facts and personal memories; subjective impressions are separate from official documentation.\n\n> Needs Verification / More Evidence Welcome\n>\n> The exact build timestamp of the initial Simplified Chinese release still needs verification. If you have installers, screenshots, or contemporary coverage, please contribute.\n\n### References\n\n[Mozilla · Firefox 3.6 Release Notes](https://www.mozilla.org/en-US/firefox/3.6/releasenotes/)";

const demoDefaultCaptionZh = "Windows 下的默认工具栏与起始页（界面示意）";
const demoDefaultCaptionEn = "Default toolbar and start page on Windows (interface mockup)";

export function localizeSeries(locale, series) {
  if (!series || normalizeLocale(locale) !== "en") return series;
  const seed = demoSeriesEn[series.id];
  const next = {
    ...series,
    years: translateYears(locale, series.years),
  };
  if (seed) {
    if (seed.zhName && series.name === seed.zhName) next.name = seed.enName;
    if (seed.zhDesc && series.description === seed.zhDesc) next.description = seed.enDesc;
  }
  return next;
}

export function localizeVersion(locale, version) {
  if (!version || normalizeLocale(locale) !== "en") return version;
  const next = {
    ...version,
    series: version.series ? localizeSeries(locale, version.series) : version.series,
  };
  if (version.body === demoFirefox36ZhBody) {
    next.body = demoFirefox36EnBody;
  } else if (
    typeof version.body === "string" &&
    version.body.includes("记录这个版本的界面、功能与使用记忆。") &&
    version.body.includes("这是一份演示档案，欢迎补充可核实的历史资料。")
  ) {
    const title = version.series ? `${next.series.name} ${version.number}` : version.number;
    next.body = `## ${title}\n\nDocumenting the interface, features, and memories of this version.\n\n> This is a demo archive entry — feel free to add verifiable historical details.`;
  }
  if (version.caption === demoDefaultCaptionZh) {
    next.caption = demoDefaultCaptionEn;
  }
  return next;
}

const demoAuthorEn = {
  林行舟: "Lin Xingzhou",
  林间: "Lin Jian",
  陈默: "Chen Mo",
  旧电脑收藏家: "Retro PC Collector",
};

const demoCommentEn = {
  "当年的 Personas 主题很有辨识度。我还留着一张安装后的截图，整理好后补充上来。":
    "Personas themes from that era were unmistakable. I still have a post-install screenshot and will upload it once sorted.",
  "发布日期已按官方 Release Notes 核对，中文版编译时间仍需要更多资料。":
    "Release date verified against the official Release Notes; the Chinese build timestamp still needs more references.",
};

export function localizeAuthor(locale, name) {
  if (normalizeLocale(locale) !== "en") return name;
  return demoAuthorEn[name] || name;
}

export function localizeComment(locale, comment) {
  if (!comment || normalizeLocale(locale) !== "en") return comment;
  return {
    ...comment,
    author: localizeAuthor(locale, comment.author),
    body: demoCommentEn[comment.body] || comment.body,
  };
}

const demoDraftTitleEn = {
  "软件时光馆 · 平台筛选交互说明": "Software Museum · Platform Filter Notes",
  "千千静听 5.0 版本资料（未完成）": "TTPlayer 5.0 Version Record (WIP)",
};

export function localizeDraft(locale, draft) {
  if (!draft || normalizeLocale(locale) !== "en") return draft;
  return {
    ...draft,
    title: demoDraftTitleEn[draft.title] || draft.title,
  };
}

export function localizeProfile(locale, profile) {
  if (!profile || normalizeLocale(locale) !== "en") return profile;
  return {
    ...profile,
    displayName: localizeAuthor(locale, profile.displayName),
    location: profile.location === "上海" ? "Shanghai" : profile.location,
    bio:
      profile.bio ===
      "在做软件考古。收集安装包、旧截图与论坛帖子，偶尔写一点版本史。相信界面也是史料。"
        ? "Practicing software archaeology — collecting installers, old screenshots, and forum threads. Interfaces are historical records too."
        : profile.bio,
    entries: Array.isArray(profile.entries)
      ? profile.entries.map((entry) => {
          const seed = demoSeriesEn[entry.seriesId];
          return seed?.zhName && entry.seriesName === seed.zhName
            ? { ...entry, seriesName: seed.enName }
            : entry;
        })
      : profile.entries,
  };
}

const knownErrorEnMap = {
  "请先登录后再操作。": "Please sign in first.",
  "邮箱或密码错误。": "Incorrect email or password.",
  "请输入有效邮箱及至少 8 位密码。": "Please enter a valid email and at least an 8-character password.",
  "邮箱已注册。": "This email is already registered.",
  "未找到该用户主页。": "User profile not found.",
  "演示模式：找回申请已接收，不会发送真实邮件。":
    "Demo mode: reset request received; no real email is sent.",
  "请输入有效邮箱。": "Please enter a valid email address.",
  "未找到该系列。": "Series not found.",
  "请填写名称、分类和适用平台。": "Please provide name, category, and platforms.",
  "该系列已存在，请搜索后添加版本。": "This series already exists. Search for it to add a version.",
  "未找到该版本。": "Version not found.",
  "请完整填写版本资料。": "Please complete all required version fields.",
  "该平台下的版本已存在。": "This version already exists for the selected platform.",
  "版本不存在。": "Version does not exist.",
  "请填写姓名。": "Please enter a display name.",
  "草稿不存在。": "Draft not found.",
  "请输入评论内容。": "Please enter a comment.",
  "用户不存在或已停用": "User not found or disabled.",
  "用户不存在或已停用。": "User not found or disabled.",
  "只能删除自己的评论": "You can only delete your own comments.",
  "只能删除自己的评论。": "You can only delete your own comments.",
  "评论不存在": "Comment not found.",
  "评论不存在。": "Comment not found.",
  "请先删除该系列下的所有版本": "Please delete all versions in this series first.",
  "请先删除该系列下的所有版本。": "Please delete all versions in this series first.",
  "只有创建者可以删除该版本": "Only the creator can delete this version.",
  "只有创建者可以删除该系列": "Only the creator can delete this series.",
  "头像不能超过 2 MiB": "Avatar must not exceed 2 MiB.",
  "请先发布所属系列": "Please publish the parent series first.",
  "草稿尚未填写完整": "Draft is incomplete. Please fill in the required fields.",
  "该系列已发布": "This series is already published.",
  "该版本已发布": "This version is already published.",
  "请上传至少一张截图，或明确暂缺": "Please upload at least one screenshot or mark screenshots as omitted.",
  "验证码无效或已过期，请重新获取": "Verification code is invalid or expired. Please request a new one.",
  "验证码必须为 6 位数字": "Verification code must be 6 digits.",
  "验证码不能为空": "Please enter the verification code.",
  "验证码发送过于频繁，请稍后重试": "Verification code requested too frequently. Please try again later.",
  "注册请求过于频繁，请稍后重试": "Too many registration attempts. Please try again later.",
  "该邮箱已被注册": "This email address is already registered.",
  "用户名已存在": "This username is already taken.",
  "邮箱不能为空": "Please enter an email address.",
  "邮箱格式不正确": "Please enter a valid email address.",
  "该系列正在被其他请求修改，请刷新后重试": "This series was updated by another request. Please refresh and try again.",
  "该版本正在被其他请求修改，请刷新后重试": "This version was updated by another request. Please refresh and try again.",
  "修订说明最多 200 字": "Revision note must be at most 200 characters.",
  "不能移除已有版本正在使用的平台": "Cannot remove a platform still used by existing versions.",
};

export function localizeError(locale, message) {
  if (normalizeLocale(locale) !== "en" || !message) return message;
  if (knownErrorEnMap[message]) return knownErrorEnMap[message];
  if (message.includes("；")) {
    const parts = message.split("；");
    const translated = parts.map((part) => knownErrorEnMap[part] || part);
    if (translated.some((part, index) => part !== parts[index])) {
      return translated.join("; ");
    }
  }
  return message;
}
