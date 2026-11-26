import SwiftUI
import WidgetKit

struct SummaryEntry: TimelineEntry {
    let date: Date
    let summary: [String: String]
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> SummaryEntry { SummaryEntry(date: Date(), summary: [:]) }
    func getSnapshot(in context: Context, completion: @escaping (SummaryEntry) -> Void) { completion(current()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<SummaryEntry>) -> Void) {
        let entry = current()
        let expiry = Date(timeIntervalSince1970: Double(entry.summary["expires"] ?? "") ?? 0)
        let entries = expiry > Date() ? [entry, SummaryEntry(date: expiry, summary: [:])] : [entry]
        completion(Timeline(entries: entries, policy: .after(Date().addingTimeInterval(900))))
    }
    private func current() -> SummaryEntry {
        let group = Bundle.main.object(forInfoDictionaryKey: "ADPAppGroup") as? String
        let defaults = group.flatMap { UserDefaults(suiteName: $0) }
        var values = defaults?.dictionary(forKey: "summary") as? [String: String] ?? [:]
        if (Double(values["expires"] ?? "") ?? 0) <= Date().timeIntervalSince1970 { values = [:] }
        return SummaryEntry(date: Date(), summary: values)
    }
}

struct DashboardWidget: Widget {
    let kind: String
    let title: String
    let symbol: String
    let route: String
    let field: String
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            VStack(alignment: .leading, spacing: 4) {
                Label(title, systemImage: symbol).font(.caption)
                Text(entry.summary[field] ?? "Open workspace").font(.headline).privacySensitive()
            }
            .containerBackground(.background, for: .widget)
            .widgetURL(URL(string: "adpone://" + route))
        }
        .configurationDisplayName(title)
        .description("Last synced from your ADP One workspace.")
        .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline])
    }
}
@main
struct ADPOneWidgets: WidgetBundle {
    var body: some Widget {
        DashboardWidget(kind: "ADPOneCalendar", title: "Next event", symbol: "calendar", route: "calendar", field: "event")
        DashboardWidget(kind: "ADPOneTasks", title: "Open tasks", symbol: "checklist", route: "my-tasks", field: "tasks")
        DashboardWidget(kind: "ADPOneHabits", title: "Habits today", symbol: "checkmark.circle", route: "my-tasks-habits", field: "habits")
        DashboardWidget(kind: "ADPOneStudy", title: "Study this week", symbol: "book", route: "academics", field: "study")
    }
}
