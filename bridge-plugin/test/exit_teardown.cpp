// Host-lifecycle regression test for the bridge server (issue #8).
//
// Drives plugin.dylib the way Rack does: dlopen, init(Plugin*), destroy() when
// the plugin exports it, then exit(). Fails if the HTTP server thread is still
// joinable at exit (std::terminate -> SIGABRT), if destroy() leaves the port
// open, or if teardown hangs.

#include <plugin/Plugin.hpp>

#include <arpa/inet.h>
#include <dlfcn.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>

namespace {

const unsigned kTimeoutSeconds = 10;

int fail(const char* msg) {
    std::fprintf(stderr, "FAIL: %s\n", msg);
    return 1;
}

// One HTTP/1.0 GET /health; true iff a 200 response with the service tag came back.
bool healthOk(int port) {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) return false;
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    std::string resp;
    if (connect(fd, reinterpret_cast<sockaddr*>(&addr), sizeof addr) == 0) {
        const char req[] = "GET /health HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n";
        if (send(fd, req, sizeof req - 1, 0) == (ssize_t) (sizeof req - 1)) {
            char buf[1024];
            ssize_t n;
            while ((n = recv(fd, buf, sizeof buf, 0)) > 0) resp.append(buf, n);
        }
    }
    close(fd);
    return resp.find(" 200 ") != std::string::npos && resp.find("vcv-bridge") != std::string::npos;
}

bool portRefuses(int port) {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) return false;
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    bool refused = connect(fd, reinterpret_cast<sockaddr*>(&addr), sizeof addr) != 0;
    close(fd);
    return refused;
}

} // namespace

int main(int argc, char** argv) {
    if (argc != 2) {
        std::fprintf(stderr, "usage: %s <plugin library>\n", argv[0]);
        return 2;
    }
    const char* portEnv = std::getenv("VCV_BRIDGE_PORT");
    if (!portEnv) return fail("VCV_BRIDGE_PORT must be set");
    const int port = std::atoi(portEnv);

    // A hung join must fail the test, not block it.
    alarm(kTimeoutSeconds);

    void* handle = dlopen(argv[1], RTLD_NOW | RTLD_LOCAL);
    if (!handle) {
        std::fprintf(stderr, "FAIL: dlopen: %s\n", dlerror());
        return 2;
    }
    using InitFn = void (*)(rack::plugin::Plugin*);
    using DestroyFn = void (*)();
    auto init = reinterpret_cast<InitFn>(dlsym(handle, "init"));
    if (!init) return fail("plugin exports no init()");
    auto destroy = reinterpret_cast<DestroyFn>(dlsym(handle, "destroy"));

    rack::plugin::Plugin plugin;
    init(&plugin);

    bool up = false;
    for (int i = 0; i < 100 && !(up = healthOk(port)); i++)
        std::this_thread::sleep_for(std::chrono::milliseconds(20));
    if (!up) return fail("bridge server never answered /health");

    // Rack calls destroy() only when the plugin exports it.
    if (destroy) {
        destroy();
        if (!portRefuses(port)) return fail("port still accepting after destroy()");
    }
    else {
        std::fprintf(stderr, "plugin exports no destroy(); exiting with the server live\n");
    }

    return 0; // exit() runs the plugin's static destructors; an abort there is the failure
}
