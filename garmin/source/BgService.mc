import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;

// Hintergrund: holt alle 15 Minuten die Tageswerte (für die Glance).
// Darf nicht in den Storage schreiben — das Ergebnis geht per Background.exit
// an AvoraApp.onBackgroundData.
(:background)
class BgService extends System.ServiceDelegate {

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        var token = Store.token();
        if (token == null) {
            Background.exit(null);
            return;
        }
        Communications.makeWebRequest(
            Store.API_URL,
            { "action" => "summary", "tzOffsetMin" => Store.tzOffsetMin() },
            {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {
                    "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                    "X-Watch-Token" => token
                },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(responseCode as Number, data as Dictionary or String or Null) as Void {
        if (responseCode == 401) {
            Background.exit({ "unpaired" => true });
        } else if (responseCode == 200 && data instanceof Dictionary && data["paired"] == true) {
            Background.exit(data);
        } else {
            Background.exit(null);
        }
    }
}
