import Foundation

protocol NetworkClient {
    func fetchJSON(from url: URL) async throws -> Data
}

struct URLSessionClient: NetworkClient {
    func fetchJSON(from url: URL) async throws -> Data {
        let (data, _) = try await URLSession.shared.data(from: url)
        return data
    }
}
