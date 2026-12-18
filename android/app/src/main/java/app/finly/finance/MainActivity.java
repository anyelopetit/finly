package app.finly.finance;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FinlyExportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
