import SwiftUI

@main
struct ProbeApp: App {
  var body: some Scene {
    WindowGroup { ContentView() }
  }
}

struct ContentView: View {
  var body: some View {
    NavigationStack {
      if Self.launchScreen == "receipt" { ReceiptView() } else { HomeView() }
    }
  }

  private static var launchScreen: String {
    #if DEBUG
    let arguments = ProcessInfo.processInfo.arguments
    if let index = arguments.firstIndex(of: "-screen"), arguments.indices.contains(index + 1) {
      return arguments[index + 1]
    }
    #endif
    return "home"
  }
}

struct HomeView: View {
  var body: some View {
    Text("Home screen").font(.largeTitle).navigationTitle("Probe Home")
  }
}

struct ReceiptView: View {
  var body: some View {
    List {
      Section("Market, 24 Oct") {
        LabeledContent("Apples", value: "2.49 €")
        LabeledContent("Bread", value: "3.10 €")
        LabeledContent("Coffee", value: "7.99 €")
      }
      Section {
        LabeledContent("Total", value: "13.58 €").bold().foregroundStyle(.tint)
      }
    }
    .navigationTitle("Receipt")
  }
}
