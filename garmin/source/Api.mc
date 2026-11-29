import Toybox.Communications;
import Toybox.Lang;

// Aufrufe der Edge Function watch-api (über Garmin Connect auf dem Handy).
module Api {

    // POST mit Uhr-Token. callback(responseCode, data)
    function post(body as Dictionary, callback as Method) as Void {
        var token = Store.token();
        var headers = { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON };
        if (token != null) {
            headers.put("X-Watch-Token", token);
        }
        body.put("tzOffsetMin", Store.tzOffsetMin());
        Communications.makeWebRequest(
            Store.API_URL,
            body,
            {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => headers,
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            callback
        );
    }
}
