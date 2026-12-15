#include "plugin.hpp"

Plugin* pluginInstance;

void init(Plugin* p) {
    pluginInstance = p;
    p->addModel(modelVCVBridge);
    bridgeStartServer();
}

// Rack calls this before unloading the library. The server thread must be
// joined here: a joinable std::thread reaching its static destructor at exit()
// calls std::terminate.
void destroy() {
    bridgeStopServer();
}
