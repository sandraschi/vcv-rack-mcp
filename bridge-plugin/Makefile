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

$(HTTPLIB):
	mkdir -p $(dir $@)
	curl -fsSL -o $@.tmp https://raw.githubusercontent.com/yhirose/cpp-httplib/$(HTTPLIB_VERSION)/httplib.h
	mv $@.tmp $@
