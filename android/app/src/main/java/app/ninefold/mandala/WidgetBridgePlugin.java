package app.ninefold.mandala;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the widgets' data from the web app (see src/lib/widget.ts) and redraws them. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String snapshot = call.getString("snapshot");
        if (snapshot == null) {
            call.reject("No snapshot");
            return;
        }
        WidgetData.save(getContext(), snapshot);
        Widgets.updateAll(getContext());
        call.resolve();
    }
}
