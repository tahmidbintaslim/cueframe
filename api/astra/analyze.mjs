import {handle} from '../../server/handler.mjs';
export const config = {api:{bodyParser:false}};
export default (req,res) => handle(req,res);
