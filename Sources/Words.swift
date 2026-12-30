import Foundation

/// The app's own words, with English as the key; the pages keep theirs in web/lang.js.
@MainActor enum Words {
    static var lang = "zh"
    /// The first language on this Mac's own list that the app speaks. macOS puts a language chosen for this app alone first.
    static var system: String {
        for l in Locale.preferredLanguages { if l.hasPrefix("zh") || l.hasPrefix("yue") { return "zh" }; if l.hasPrefix("en") { return "en" } }
        return "en"
    }
    static let zh: [String: String] = [
        "Make a cat from photos, or edit one…": "用照片做一只猫，或修改…", "Guide": "使用指南", "Same as this Mac": "跟随系统", "Follow the pointer": "跟着鼠标", "Hide the cat": "藏起小猫",
        "Personality": "性格", "Easy-going": "随和", "Lazy": "懒洋洋", "Shy": "胆小", "Playful": "爱玩", "Clingy": "黏人", "Grumpy": "暴脾气", "Hunter": "小猎手",
        "Size": "大小", "Small and lively": "小巧活泼", "Medium": "中等", "Large and calm": "大只沉稳", "Extra large": "特大",
        "Chasing speed": "追赶速度", "Relaxed": "悠闲", "Natural": "自然", "Quick": "敏捷", "Distance from the pointer": "和鼠标的距离", "Close": "近", "Normal": "适中", "Far": "远",
        "Sounds": "声音", "Off": "关闭", "Purring only": "只有呼噜声", "All sounds": "全部声音", "Move this cat to the Bin…": "把这只猫移到废纸篓…", "Quit Pawpoint": "退出 Pawpoint",
        "Edit": "编辑", "Undo": "撤销", "Cut": "剪切", "Copy": "拷贝", "Paste": "粘贴", "Select All": "全选", "Window": "窗口", "Close window": "关闭窗口",
        "Move %@ to the Bin?": "要把“%@”移到废纸篓吗？", "Move to Bin": "移到废纸篓", "Cancel": "取消", "Choose 1–3 photos of your cat": "选择 1–3 张你家猫的照片", "My cat": "我的猫",
    ]
}
@MainActor func T(_ s: String) -> String { Words.lang == "zh" ? Words.zh[s] ?? s : s }
