import { view} from '../fuseo/view.js';

class OM {
    static async home (request, context) {
        return view('home', {}, context);
    }
}

export default OM;