package app.finly.finance;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "FinlyExport")
public class FinlyExportPlugin extends Plugin {
    private final AtomicBoolean busy = new AtomicBoolean();

    // Never serialize the financial data into the Android activity state.
    @Override
    protected Bundle saveInstanceState() {
        return null;
    }

    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename", "");
        if (!filename.matches("finly-[a-z0-9-]+[.](json|csv)") || call.getString("content") == null) {
            call.reject("Archivo inválido");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("Ya hay una exportación en curso");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(filename.endsWith(".json") ? "application/json" : "text/csv")
            .putExtra(Intent.EXTRA_TITLE, filename);
        getBridge().executeOnMainThread(() -> {
            try {
                startActivityForResult(call, intent, "writeDocument");
            } catch (RuntimeException error) {
                busy.set(false);
                call.reject("No se pudo abrir el selector de archivos");
            }
        });
    }

    @ActivityCallback
    private void writeDocument(PluginCall call, ActivityResult result) {
        if (call == null) {
            busy.set(false);
            return;
        }
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            busy.set(false);
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null || !"content".equals(uri.getScheme())) {
            busy.set(false);
            call.reject("Destino no disponible");
            return;
        }
        getBridge().execute(() -> {
            try {
                try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (output == null) throw new IOException();
                    output.write(call.getString("content").getBytes(StandardCharsets.UTF_8));
                }
                call.resolve(new JSObject().put("saved", true));
            } catch (IOException | RuntimeException error) {
                call.reject("No se pudo completar el archivo");
            } finally {
                busy.set(false);
            }
        });
    }
}
