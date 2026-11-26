# Motion components

NumberTicker and BlurFade are adapted from Magic UI's MIT-licensed registry:
- https://magicui.design/r/number-ticker.json
- https://magicui.design/r/blur-fade.json

ADP uses short entry animations, reduced-motion fallbacks, and a separate accessible final number so assistive technology does not announce every animation frame. The focus countdown uses its existing timestamp-based implementation, not NumberTicker.

The interface combines existing shadcn/ui Tabs and Collapsible with only daisyUI's prefixed skeleton, radialprogress, and status components. daisyUI themes and global base styles are not enabled. Apple's Materials guidance informs the translucent navigation layer; this is a web implementation, not SwiftUI or a native Apple UI.
