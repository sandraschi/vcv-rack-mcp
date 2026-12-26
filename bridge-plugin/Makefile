RACK_DIR ?= ../../Rack-SDK

include $(RACK_DIR)/arch.mk

HTTPLIB_VERSION := v0.69.0
HTTPLIB := dep/include/httplib.h

FLAGS += -Idep/include

ifdef ARCH_WIN
	FLAGS += -D_WIN32_WINNT=0x0A00
	LDFLAGS += -lws2_32
endif

SOURCES += $(wildcard src/*.cpp)
DISTRIBUTABLES += res

include $(RACK_DIR)/plugin.mk

$(OBJECTS): $(HTTPLIB)

# Host-lifecycle test: load the plugin as Rack does and check it exits cleanly.
# POSIX only (dlopen).
TEST_BIN := build/test/exit_teardown
TEST_PORT ?= 11299

$(TEST_BIN): test/exit_teardown.cpp
	@mkdir -p $(dir $@)
	$(CXX) $(CXXFLAGS) -o $@ $< -L$(RACK_DIR) -lRack -ldl

test: $(TARGET) $(TEST_BIN)
	VCV_BRIDGE_PORT=$(TEST_PORT) DYLD_LIBRARY_PATH=$(RACK_DIR) LD_LIBRARY_PATH=$(RACK_DIR) $(TEST_BIN) ./$(TARGET)
	@echo "exit_teardown: PASS"

.PHONY: test

$(HTTPLIB):
	mkdir -p $(dir $@)
	curl -fsSL -o $@.tmp https://raw.githubusercontent.com/yhirose/cpp-httplib/$(HTTPLIB_VERSION)/httplib.h
	mv $@.tmp $@
