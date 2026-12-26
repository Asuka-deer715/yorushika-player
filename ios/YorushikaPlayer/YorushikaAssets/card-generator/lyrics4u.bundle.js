(function(global){
var __mods = {}; var __cache = {};
function __resolve(from, req){
  if (!req.startsWith(".")) return req;
  var base = from.includes("/") ? from.slice(0, from.lastIndexOf("/")) : "";
  var segs = (base ? base.split("/") : []).concat(req.split("/"));
  var out = [];
  for (var i = 0; i < segs.length; i++) {
    var s = segs[i];
    if (!s || s === ".") continue;
    if (s === "..") out.pop(); else out.push(s);
  }
  var p = out.join("/");
  return p.endsWith(".js") ? p : p + ".js";
}
function __req(id){
  if (__cache[id]) return __cache[id].exports;
  var fn = __mods[id];
  if (!fn) throw new Error("Module not found: " + id);
  var m = { exports: {} }; __cache[id] = m;
  fn(function(r){ return __req(__resolve(id, r)); }, m, m.exports);
  return m.exports;
}
__mods["vendor/qrcode.js"] = function(require, module, exports){
"use strict";
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
Object.defineProperty(exports, "__esModule", { value: true });
var qrcode = function () {
    //---------------------------------------------------------------------
    // qrcode
    //---------------------------------------------------------------------
    /**
     * qrcode
     * @param typeNumber 1 to 40
     * @param errorCorrectionLevel 'L','M','Q','H'
     */
    var qrcode = function (typeNumber, errorCorrectionLevel) {
        var PAD0 = 0xEC;
        var PAD1 = 0x11;
        var _typeNumber = typeNumber;
        var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
        var _modules = null;
        var _moduleCount = 0;
        var _dataCache = null;
        var _dataList = [];
        var _this = {};
        var makeImpl = function (test, maskPattern) {
            _moduleCount = _typeNumber * 4 + 17;
            _modules = function (moduleCount) {
                var modules = new Array(moduleCount);
                for (var row = 0; row < moduleCount; row += 1) {
                    modules[row] = new Array(moduleCount);
                    for (var col = 0; col < moduleCount; col += 1) {
                        modules[row][col] = null;
                    }
                }
                return modules;
            }(_moduleCount);
            setupPositionProbePattern(0, 0);
            setupPositionProbePattern(_moduleCount - 7, 0);
            setupPositionProbePattern(0, _moduleCount - 7);
            setupPositionAdjustPattern();
            setupTimingPattern();
            setupTypeInfo(test, maskPattern);
            if (_typeNumber >= 7) {
                setupTypeNumber(test);
            }
            if (_dataCache == null) {
                _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
            }
            mapData(_dataCache, maskPattern);
        };
        var setupPositionProbePattern = function (row, col) {
            for (var r = -1; r <= 7; r += 1) {
                if (row + r <= -1 || _moduleCount <= row + r)
                    continue;
                for (var c = -1; c <= 7; c += 1) {
                    if (col + c <= -1 || _moduleCount <= col + c)
                        continue;
                    if ((0 <= r && r <= 6 && (c == 0 || c == 6))
                        || (0 <= c && c <= 6 && (r == 0 || r == 6))
                        || (2 <= r && r <= 4 && 2 <= c && c <= 4)) {
                        _modules[row + r][col + c] = true;
                    }
                    else {
                        _modules[row + r][col + c] = false;
                    }
                }
            }
        };
        var getBestMaskPattern = function () {
            var minLostPoint = 0;
            var pattern = 0;
            for (var i = 0; i < 8; i += 1) {
                makeImpl(true, i);
                var lostPoint = QRUtil.getLostPoint(_this);
                if (i == 0 || minLostPoint > lostPoint) {
                    minLostPoint = lostPoint;
                    pattern = i;
                }
            }
            return pattern;
        };
        var setupTimingPattern = function () {
            for (var r = 8; r < _moduleCount - 8; r += 1) {
                if (_modules[r][6] != null) {
                    continue;
                }
                _modules[r][6] = (r % 2 == 0);
            }
            for (var c = 8; c < _moduleCount - 8; c += 1) {
                if (_modules[6][c] != null) {
                    continue;
                }
                _modules[6][c] = (c % 2 == 0);
            }
        };
        var setupPositionAdjustPattern = function () {
            var pos = QRUtil.getPatternPosition(_typeNumber);
            for (var i = 0; i < pos.length; i += 1) {
                for (var j = 0; j < pos.length; j += 1) {
                    var row = pos[i];
                    var col = pos[j];
                    if (_modules[row][col] != null) {
                        continue;
                    }
                    for (var r = -2; r <= 2; r += 1) {
                        for (var c = -2; c <= 2; c += 1) {
                            if (r == -2 || r == 2 || c == -2 || c == 2
                                || (r == 0 && c == 0)) {
                                _modules[row + r][col + c] = true;
                            }
                            else {
                                _modules[row + r][col + c] = false;
                            }
                        }
                    }
                }
            }
        };
        var setupTypeNumber = function (test) {
            var bits = QRUtil.getBCHTypeNumber(_typeNumber);
            for (var i = 0; i < 18; i += 1) {
                var mod = (!test && ((bits >> i) & 1) == 1);
                _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
            }
            for (var i = 0; i < 18; i += 1) {
                var mod = (!test && ((bits >> i) & 1) == 1);
                _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
            }
        };
        var setupTypeInfo = function (test, maskPattern) {
            var data = (_errorCorrectionLevel << 3) | maskPattern;
            var bits = QRUtil.getBCHTypeInfo(data);
            // vertical
            for (var i = 0; i < 15; i += 1) {
                var mod = (!test && ((bits >> i) & 1) == 1);
                if (i < 6) {
                    _modules[i][8] = mod;
                }
                else if (i < 8) {
                    _modules[i + 1][8] = mod;
                }
                else {
                    _modules[_moduleCount - 15 + i][8] = mod;
                }
            }
            // horizontal
            for (var i = 0; i < 15; i += 1) {
                var mod = (!test && ((bits >> i) & 1) == 1);
                if (i < 8) {
                    _modules[8][_moduleCount - i - 1] = mod;
                }
                else if (i < 9) {
                    _modules[8][15 - i - 1 + 1] = mod;
                }
                else {
                    _modules[8][15 - i - 1] = mod;
                }
            }
            // fixed module
            _modules[_moduleCount - 8][8] = (!test);
        };
        var mapData = function (data, maskPattern) {
            var inc = -1;
            var row = _moduleCount - 1;
            var bitIndex = 7;
            var byteIndex = 0;
            var maskFunc = QRUtil.getMaskFunction(maskPattern);
            for (var col = _moduleCount - 1; col > 0; col -= 2) {
                if (col == 6)
                    col -= 1;
                while (true) {
                    for (var c = 0; c < 2; c += 1) {
                        if (_modules[row][col - c] == null) {
                            var dark = false;
                            if (byteIndex < data.length) {
                                dark = (((data[byteIndex] >>> bitIndex) & 1) == 1);
                            }
                            var mask = maskFunc(row, col - c);
                            if (mask) {
                                dark = !dark;
                            }
                            _modules[row][col - c] = dark;
                            bitIndex -= 1;
                            if (bitIndex == -1) {
                                byteIndex += 1;
                                bitIndex = 7;
                            }
                        }
                    }
                    row += inc;
                    if (row < 0 || _moduleCount <= row) {
                        row -= inc;
                        inc = -inc;
                        break;
                    }
                }
            }
        };
        var createBytes = function (buffer, rsBlocks) {
            var offset = 0;
            var maxDcCount = 0;
            var maxEcCount = 0;
            var dcdata = new Array(rsBlocks.length);
            var ecdata = new Array(rsBlocks.length);
            for (var r = 0; r < rsBlocks.length; r += 1) {
                var dcCount = rsBlocks[r].dataCount;
                var ecCount = rsBlocks[r].totalCount - dcCount;
                maxDcCount = Math.max(maxDcCount, dcCount);
                maxEcCount = Math.max(maxEcCount, ecCount);
                dcdata[r] = new Array(dcCount);
                for (var i = 0; i < dcdata[r].length; i += 1) {
                    dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
                }
                offset += dcCount;
                var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
                var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
                var modPoly = rawPoly.mod(rsPoly);
                ecdata[r] = new Array(rsPoly.getLength() - 1);
                for (var i = 0; i < ecdata[r].length; i += 1) {
                    var modIndex = i + modPoly.getLength() - ecdata[r].length;
                    ecdata[r][i] = (modIndex >= 0) ? modPoly.getAt(modIndex) : 0;
                }
            }
            var totalCodeCount = 0;
            for (var i = 0; i < rsBlocks.length; i += 1) {
                totalCodeCount += rsBlocks[i].totalCount;
            }
            var data = new Array(totalCodeCount);
            var index = 0;
            for (var i = 0; i < maxDcCount; i += 1) {
                for (var r = 0; r < rsBlocks.length; r += 1) {
                    if (i < dcdata[r].length) {
                        data[index] = dcdata[r][i];
                        index += 1;
                    }
                }
            }
            for (var i = 0; i < maxEcCount; i += 1) {
                for (var r = 0; r < rsBlocks.length; r += 1) {
                    if (i < ecdata[r].length) {
                        data[index] = ecdata[r][i];
                        index += 1;
                    }
                }
            }
            return data;
        };
        var createData = function (typeNumber, errorCorrectionLevel, dataList) {
            var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);
            var buffer = qrBitBuffer();
            for (var i = 0; i < dataList.length; i += 1) {
                var data = dataList[i];
                buffer.put(data.getMode(), 4);
                buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber));
                data.write(buffer);
            }
            // calc num max data.
            var totalDataCount = 0;
            for (var i = 0; i < rsBlocks.length; i += 1) {
                totalDataCount += rsBlocks[i].dataCount;
            }
            if (buffer.getLengthInBits() > totalDataCount * 8) {
                throw 'code length overflow. ('
                    + buffer.getLengthInBits()
                    + '>'
                    + totalDataCount * 8
                    + ')';
            }
            // end code
            if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
                buffer.put(0, 4);
            }
            // padding
            while (buffer.getLengthInBits() % 8 != 0) {
                buffer.putBit(false);
            }
            // padding
            while (true) {
                if (buffer.getLengthInBits() >= totalDataCount * 8) {
                    break;
                }
                buffer.put(PAD0, 8);
                if (buffer.getLengthInBits() >= totalDataCount * 8) {
                    break;
                }
                buffer.put(PAD1, 8);
            }
            return createBytes(buffer, rsBlocks);
        };
        _this.addData = function (data, mode) {
            mode = mode || 'Byte';
            var newData = null;
            switch (mode) {
                case 'Numeric':
                    newData = qrNumber(data);
                    break;
                case 'Alphanumeric':
                    newData = qrAlphaNum(data);
                    break;
                case 'Byte':
                    newData = qr8BitByte(data);
                    break;
                case 'Kanji':
                    newData = qrKanji(data);
                    break;
                default:
                    throw 'mode:' + mode;
            }
            _dataList.push(newData);
            _dataCache = null;
        };
        _this.isDark = function (row, col) {
            if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
                throw row + ',' + col;
            }
            return _modules[row][col];
        };
        _this.getModuleCount = function () {
            return _moduleCount;
        };
        _this.make = function () {
            if (_typeNumber < 1) {
                var typeNumber = 1;
                for (; typeNumber < 40; typeNumber++) {
                    var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
                    var buffer = qrBitBuffer();
                    for (var i = 0; i < _dataList.length; i++) {
                        var data = _dataList[i];
                        buffer.put(data.getMode(), 4);
                        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber));
                        data.write(buffer);
                    }
                    var totalDataCount = 0;
                    for (var i = 0; i < rsBlocks.length; i++) {
                        totalDataCount += rsBlocks[i].dataCount;
                    }
                    if (buffer.getLengthInBits() <= totalDataCount * 8) {
                        break;
                    }
                }
                _typeNumber = typeNumber;
            }
            makeImpl(false, getBestMaskPattern());
        };
        _this.createTableTag = function (cellSize, margin) {
            cellSize = cellSize || 2;
            margin = (typeof margin == 'undefined') ? cellSize * 4 : margin;
            var qrHtml = '';
            qrHtml += '<table style="';
            qrHtml += ' border-width: 0px; border-style: none;';
            qrHtml += ' border-collapse: collapse;';
            qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
            qrHtml += '">';
            qrHtml += '<tbody>';
            for (var r = 0; r < _this.getModuleCount(); r += 1) {
                qrHtml += '<tr>';
                for (var c = 0; c < _this.getModuleCount(); c += 1) {
                    qrHtml += '<td style="';
                    qrHtml += ' border-width: 0px; border-style: none;';
                    qrHtml += ' border-collapse: collapse;';
                    qrHtml += ' padding: 0px; margin: 0px;';
                    qrHtml += ' width: ' + cellSize + 'px;';
                    qrHtml += ' height: ' + cellSize + 'px;';
                    qrHtml += ' background-color: ';
                    qrHtml += _this.isDark(r, c) ? '#000000' : '#ffffff';
                    qrHtml += ';';
                    qrHtml += '"/>';
                }
                qrHtml += '</tr>';
            }
            qrHtml += '</tbody>';
            qrHtml += '</table>';
            return qrHtml;
        };
        _this.createSvgTag = function (cellSize, margin, alt, title) {
            var opts = {};
            if (typeof arguments[0] == 'object') {
                // Called by options.
                opts = arguments[0];
                // overwrite cellSize and margin.
                cellSize = opts.cellSize;
                margin = opts.margin;
                alt = opts.alt;
                title = opts.title;
            }
            cellSize = cellSize || 2;
            margin = (typeof margin == 'undefined') ? cellSize * 4 : margin;
            // Compose alt property surrogate
            alt = (typeof alt === 'string') ? { text: alt } : alt || {};
            alt.text = alt.text || null;
            alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;
            // Compose title property surrogate
            title = (typeof title === 'string') ? { text: title } : title || {};
            title.text = title.text || null;
            title.id = (title.text) ? title.id || 'qrcode-title' : null;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var c, mc, r, mr, qrSvg = '', rect;
            rect = 'l' + cellSize + ',0 0,' + cellSize +
                ' -' + cellSize + ',0 0,-' + cellSize + 'z ';
            qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
            qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
            qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
            qrSvg += ' preserveAspectRatio="xMinYMin meet"';
            qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
                escapeXml([title.id, alt.id].join(' ').trim()) + '"' : '';
            qrSvg += '>';
            qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
                escapeXml(title.text) + '</title>' : '';
            qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
                escapeXml(alt.text) + '</description>' : '';
            qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
            qrSvg += '<path d="';
            for (r = 0; r < _this.getModuleCount(); r += 1) {
                mr = r * cellSize + margin;
                for (c = 0; c < _this.getModuleCount(); c += 1) {
                    if (_this.isDark(r, c)) {
                        mc = c * cellSize + margin;
                        qrSvg += 'M' + mc + ',' + mr + rect;
                    }
                }
            }
            qrSvg += '" stroke="transparent" fill="black"/>';
            qrSvg += '</svg>';
            return qrSvg;
        };
        _this.createDataURL = function (cellSize, margin) {
            cellSize = cellSize || 2;
            margin = (typeof margin == 'undefined') ? cellSize * 4 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            return createDataURL(size, size, function (x, y) {
                if (min <= x && x < max && min <= y && y < max) {
                    var c = Math.floor((x - min) / cellSize);
                    var r = Math.floor((y - min) / cellSize);
                    return _this.isDark(r, c) ? 0 : 1;
                }
                else {
                    return 1;
                }
            });
        };
        _this.createImgTag = function (cellSize, margin, alt) {
            cellSize = cellSize || 2;
            margin = (typeof margin == 'undefined') ? cellSize * 4 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var img = '';
            img += '<img';
            img += '\u0020src="';
            img += _this.createDataURL(cellSize, margin);
            img += '"';
            img += '\u0020width="';
            img += size;
            img += '"';
            img += '\u0020height="';
            img += size;
            img += '"';
            if (alt) {
                img += '\u0020alt="';
                img += escapeXml(alt);
                img += '"';
            }
            img += '/>';
            return img;
        };
        var escapeXml = function (s) {
            var escaped = '';
            for (var i = 0; i < s.length; i += 1) {
                var c = s.charAt(i);
                switch (c) {
                    case '<':
                        escaped += '&lt;';
                        break;
                    case '>':
                        escaped += '&gt;';
                        break;
                    case '&':
                        escaped += '&amp;';
                        break;
                    case '"':
                        escaped += '&quot;';
                        break;
                    default:
                        escaped += c;
                        break;
                }
            }
            return escaped;
        };
        var _createHalfASCII = function (margin) {
            var cellSize = 1;
            margin = (typeof margin == 'undefined') ? cellSize * 2 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            var y, x, r1, r2, p;
            var blocks = {
                '██': '█',
                '█ ': '▀',
                ' █': '▄',
                '  ': ' '
            };
            var blocksLastLineNoMargin = {
                '██': '▀',
                '█ ': '▀',
                ' █': ' ',
                '  ': ' '
            };
            var ascii = '';
            for (y = 0; y < size; y += 2) {
                r1 = Math.floor((y - min) / cellSize);
                r2 = Math.floor((y + 1 - min) / cellSize);
                for (x = 0; x < size; x += 1) {
                    p = '█';
                    if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
                        p = ' ';
                    }
                    if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
                        p += ' ';
                    }
                    else {
                        p += '█';
                    }
                    // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
                    ascii += (margin < 1 && y + 1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
                }
                ascii += '\n';
            }
            if (size % 2 && margin > 0) {
                return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join('▀');
            }
            return ascii.substring(0, ascii.length - 1);
        };
        _this.createASCII = function (cellSize, margin) {
            cellSize = cellSize || 1;
            if (cellSize < 2) {
                return _createHalfASCII(margin);
            }
            cellSize -= 1;
            margin = (typeof margin == 'undefined') ? cellSize * 2 : margin;
            var size = _this.getModuleCount() * cellSize + margin * 2;
            var min = margin;
            var max = size - margin;
            var y, x, r, p;
            var white = Array(cellSize + 1).join('██');
            var black = Array(cellSize + 1).join('  ');
            var ascii = '';
            var line = '';
            for (y = 0; y < size; y += 1) {
                r = Math.floor((y - min) / cellSize);
                line = '';
                for (x = 0; x < size; x += 1) {
                    p = 1;
                    if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
                        p = 0;
                    }
                    // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
                    line += p ? white : black;
                }
                for (r = 0; r < cellSize; r += 1) {
                    ascii += line + '\n';
                }
            }
            return ascii.substring(0, ascii.length - 1);
        };
        _this.renderTo2dContext = function (context, cellSize) {
            cellSize = cellSize || 2;
            var length = _this.getModuleCount();
            for (var row = 0; row < length; row++) {
                for (var col = 0; col < length; col++) {
                    context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
                    context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
                }
            }
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // qrcode.stringToBytes
    //---------------------------------------------------------------------
    qrcode.stringToBytesFuncs = {
        'default': function (s) {
            var bytes = [];
            for (var i = 0; i < s.length; i += 1) {
                var c = s.charCodeAt(i);
                bytes.push(c & 0xff);
            }
            return bytes;
        }
    };
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];
    //---------------------------------------------------------------------
    // qrcode.createStringToBytes
    //---------------------------------------------------------------------
    /**
     * @param unicodeData base64 string of byte array.
     * [16bit Unicode],[16bit Bytes], ...
     * @param numChars
     */
    qrcode.createStringToBytes = function (unicodeData, numChars) {
        // create conversion map.
        var unicodeMap = function () {
            var bin = base64DecodeInputStream(unicodeData);
            var read = function () {
                var b = bin.read();
                if (b == -1)
                    throw 'eof';
                return b;
            };
            var count = 0;
            var unicodeMap = {};
            while (true) {
                var b0 = bin.read();
                if (b0 == -1)
                    break;
                var b1 = read();
                var b2 = read();
                var b3 = read();
                var k = String.fromCharCode((b0 << 8) | b1);
                var v = (b2 << 8) | b3;
                unicodeMap[k] = v;
                count += 1;
            }
            if (count != numChars) {
                throw count + ' != ' + numChars;
            }
            return unicodeMap;
        }();
        var unknownChar = '?'.charCodeAt(0);
        return function (s) {
            var bytes = [];
            for (var i = 0; i < s.length; i += 1) {
                var c = s.charCodeAt(i);
                if (c < 128) {
                    bytes.push(c);
                }
                else {
                    var b = unicodeMap[s.charAt(i)];
                    if (typeof b == 'number') {
                        if ((b & 0xff) == b) {
                            // 1byte
                            bytes.push(b);
                        }
                        else {
                            // 2bytes
                            bytes.push(b >>> 8);
                            bytes.push(b & 0xff);
                        }
                    }
                    else {
                        bytes.push(unknownChar);
                    }
                }
            }
            return bytes;
        };
    };
    //---------------------------------------------------------------------
    // QRMode
    //---------------------------------------------------------------------
    var QRMode = {
        MODE_NUMBER: 1 << 0,
        MODE_ALPHA_NUM: 1 << 1,
        MODE_8BIT_BYTE: 1 << 2,
        MODE_KANJI: 1 << 3
    };
    //---------------------------------------------------------------------
    // QRErrorCorrectionLevel
    //---------------------------------------------------------------------
    var QRErrorCorrectionLevel = {
        L: 1,
        M: 0,
        Q: 3,
        H: 2
    };
    //---------------------------------------------------------------------
    // QRMaskPattern
    //---------------------------------------------------------------------
    var QRMaskPattern = {
        PATTERN000: 0,
        PATTERN001: 1,
        PATTERN010: 2,
        PATTERN011: 3,
        PATTERN100: 4,
        PATTERN101: 5,
        PATTERN110: 6,
        PATTERN111: 7
    };
    //---------------------------------------------------------------------
    // QRUtil
    //---------------------------------------------------------------------
    var QRUtil = function () {
        var PATTERN_POSITION_TABLE = [
            [],
            [6, 18],
            [6, 22],
            [6, 26],
            [6, 30],
            [6, 34],
            [6, 22, 38],
            [6, 24, 42],
            [6, 26, 46],
            [6, 28, 50],
            [6, 30, 54],
            [6, 32, 58],
            [6, 34, 62],
            [6, 26, 46, 66],
            [6, 26, 48, 70],
            [6, 26, 50, 74],
            [6, 30, 54, 78],
            [6, 30, 56, 82],
            [6, 30, 58, 86],
            [6, 34, 62, 90],
            [6, 28, 50, 72, 94],
            [6, 26, 50, 74, 98],
            [6, 30, 54, 78, 102],
            [6, 28, 54, 80, 106],
            [6, 32, 58, 84, 110],
            [6, 30, 58, 86, 114],
            [6, 34, 62, 90, 118],
            [6, 26, 50, 74, 98, 122],
            [6, 30, 54, 78, 102, 126],
            [6, 26, 52, 78, 104, 130],
            [6, 30, 56, 82, 108, 134],
            [6, 34, 60, 86, 112, 138],
            [6, 30, 58, 86, 114, 142],
            [6, 34, 62, 90, 118, 146],
            [6, 30, 54, 78, 102, 126, 150],
            [6, 24, 50, 76, 102, 128, 154],
            [6, 28, 54, 80, 106, 132, 158],
            [6, 32, 58, 84, 110, 136, 162],
            [6, 26, 54, 82, 110, 138, 166],
            [6, 30, 58, 86, 114, 142, 170]
        ];
        var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
        var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
        var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);
        var _this = {};
        var getBCHDigit = function (data) {
            var digit = 0;
            while (data != 0) {
                digit += 1;
                data >>>= 1;
            }
            return digit;
        };
        _this.getBCHTypeInfo = function (data) {
            var d = data << 10;
            while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
                d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15)));
            }
            return ((data << 10) | d) ^ G15_MASK;
        };
        _this.getBCHTypeNumber = function (data) {
            var d = data << 12;
            while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
                d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18)));
            }
            return (data << 12) | d;
        };
        _this.getPatternPosition = function (typeNumber) {
            return PATTERN_POSITION_TABLE[typeNumber - 1];
        };
        _this.getMaskFunction = function (maskPattern) {
            switch (maskPattern) {
                case QRMaskPattern.PATTERN000:
                    return function (i, j) { return (i + j) % 2 == 0; };
                case QRMaskPattern.PATTERN001:
                    return function (i, j) { return i % 2 == 0; };
                case QRMaskPattern.PATTERN010:
                    return function (i, j) { return j % 3 == 0; };
                case QRMaskPattern.PATTERN011:
                    return function (i, j) { return (i + j) % 3 == 0; };
                case QRMaskPattern.PATTERN100:
                    return function (i, j) { return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0; };
                case QRMaskPattern.PATTERN101:
                    return function (i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
                case QRMaskPattern.PATTERN110:
                    return function (i, j) { return ((i * j) % 2 + (i * j) % 3) % 2 == 0; };
                case QRMaskPattern.PATTERN111:
                    return function (i, j) { return ((i * j) % 3 + (i + j) % 2) % 2 == 0; };
                default:
                    throw 'bad maskPattern:' + maskPattern;
            }
        };
        _this.getErrorCorrectPolynomial = function (errorCorrectLength) {
            var a = qrPolynomial([1], 0);
            for (var i = 0; i < errorCorrectLength; i += 1) {
                a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
            }
            return a;
        };
        _this.getLengthInBits = function (mode, type) {
            if (1 <= type && type < 10) {
                // 1 - 9
                switch (mode) {
                    case QRMode.MODE_NUMBER: return 10;
                    case QRMode.MODE_ALPHA_NUM: return 9;
                    case QRMode.MODE_8BIT_BYTE: return 8;
                    case QRMode.MODE_KANJI: return 8;
                    default:
                        throw 'mode:' + mode;
                }
            }
            else if (type < 27) {
                // 10 - 26
                switch (mode) {
                    case QRMode.MODE_NUMBER: return 12;
                    case QRMode.MODE_ALPHA_NUM: return 11;
                    case QRMode.MODE_8BIT_BYTE: return 16;
                    case QRMode.MODE_KANJI: return 10;
                    default:
                        throw 'mode:' + mode;
                }
            }
            else if (type < 41) {
                // 27 - 40
                switch (mode) {
                    case QRMode.MODE_NUMBER: return 14;
                    case QRMode.MODE_ALPHA_NUM: return 13;
                    case QRMode.MODE_8BIT_BYTE: return 16;
                    case QRMode.MODE_KANJI: return 12;
                    default:
                        throw 'mode:' + mode;
                }
            }
            else {
                throw 'type:' + type;
            }
        };
        _this.getLostPoint = function (qrcode) {
            var moduleCount = qrcode.getModuleCount();
            var lostPoint = 0;
            // LEVEL1
            for (var row = 0; row < moduleCount; row += 1) {
                for (var col = 0; col < moduleCount; col += 1) {
                    var sameCount = 0;
                    var dark = qrcode.isDark(row, col);
                    for (var r = -1; r <= 1; r += 1) {
                        if (row + r < 0 || moduleCount <= row + r) {
                            continue;
                        }
                        for (var c = -1; c <= 1; c += 1) {
                            if (col + c < 0 || moduleCount <= col + c) {
                                continue;
                            }
                            if (r == 0 && c == 0) {
                                continue;
                            }
                            if (dark == qrcode.isDark(row + r, col + c)) {
                                sameCount += 1;
                            }
                        }
                    }
                    if (sameCount > 5) {
                        lostPoint += (3 + sameCount - 5);
                    }
                }
            }
            ;
            // LEVEL2
            for (var row = 0; row < moduleCount - 1; row += 1) {
                for (var col = 0; col < moduleCount - 1; col += 1) {
                    var count = 0;
                    if (qrcode.isDark(row, col))
                        count += 1;
                    if (qrcode.isDark(row + 1, col))
                        count += 1;
                    if (qrcode.isDark(row, col + 1))
                        count += 1;
                    if (qrcode.isDark(row + 1, col + 1))
                        count += 1;
                    if (count == 0 || count == 4) {
                        lostPoint += 3;
                    }
                }
            }
            // LEVEL3
            for (var row = 0; row < moduleCount; row += 1) {
                for (var col = 0; col < moduleCount - 6; col += 1) {
                    if (qrcode.isDark(row, col)
                        && !qrcode.isDark(row, col + 1)
                        && qrcode.isDark(row, col + 2)
                        && qrcode.isDark(row, col + 3)
                        && qrcode.isDark(row, col + 4)
                        && !qrcode.isDark(row, col + 5)
                        && qrcode.isDark(row, col + 6)) {
                        lostPoint += 40;
                    }
                }
            }
            for (var col = 0; col < moduleCount; col += 1) {
                for (var row = 0; row < moduleCount - 6; row += 1) {
                    if (qrcode.isDark(row, col)
                        && !qrcode.isDark(row + 1, col)
                        && qrcode.isDark(row + 2, col)
                        && qrcode.isDark(row + 3, col)
                        && qrcode.isDark(row + 4, col)
                        && !qrcode.isDark(row + 5, col)
                        && qrcode.isDark(row + 6, col)) {
                        lostPoint += 40;
                    }
                }
            }
            // LEVEL4
            var darkCount = 0;
            for (var col = 0; col < moduleCount; col += 1) {
                for (var row = 0; row < moduleCount; row += 1) {
                    if (qrcode.isDark(row, col)) {
                        darkCount += 1;
                    }
                }
            }
            var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
            lostPoint += ratio * 10;
            return lostPoint;
        };
        return _this;
    }();
    //---------------------------------------------------------------------
    // QRMath
    //---------------------------------------------------------------------
    var QRMath = function () {
        var EXP_TABLE = new Array(256);
        var LOG_TABLE = new Array(256);
        // initialize tables
        for (var i = 0; i < 8; i += 1) {
            EXP_TABLE[i] = 1 << i;
        }
        for (var i = 8; i < 256; i += 1) {
            EXP_TABLE[i] = EXP_TABLE[i - 4]
                ^ EXP_TABLE[i - 5]
                ^ EXP_TABLE[i - 6]
                ^ EXP_TABLE[i - 8];
        }
        for (var i = 0; i < 255; i += 1) {
            LOG_TABLE[EXP_TABLE[i]] = i;
        }
        var _this = {};
        _this.glog = function (n) {
            if (n < 1) {
                throw 'glog(' + n + ')';
            }
            return LOG_TABLE[n];
        };
        _this.gexp = function (n) {
            while (n < 0) {
                n += 255;
            }
            while (n >= 256) {
                n -= 255;
            }
            return EXP_TABLE[n];
        };
        return _this;
    }();
    //---------------------------------------------------------------------
    // qrPolynomial
    //---------------------------------------------------------------------
    function qrPolynomial(num, shift) {
        if (typeof num.length == 'undefined') {
            throw num.length + '/' + shift;
        }
        var _num = function () {
            var offset = 0;
            while (offset < num.length && num[offset] == 0) {
                offset += 1;
            }
            var _num = new Array(num.length - offset + shift);
            for (var i = 0; i < num.length - offset; i += 1) {
                _num[i] = num[i + offset];
            }
            return _num;
        }();
        var _this = {};
        _this.getAt = function (index) {
            return _num[index];
        };
        _this.getLength = function () {
            return _num.length;
        };
        _this.multiply = function (e) {
            var num = new Array(_this.getLength() + e.getLength() - 1);
            for (var i = 0; i < _this.getLength(); i += 1) {
                for (var j = 0; j < e.getLength(); j += 1) {
                    num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
                }
            }
            return qrPolynomial(num, 0);
        };
        _this.mod = function (e) {
            if (_this.getLength() - e.getLength() < 0) {
                return _this;
            }
            var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
            var num = new Array(_this.getLength());
            for (var i = 0; i < _this.getLength(); i += 1) {
                num[i] = _this.getAt(i);
            }
            for (var i = 0; i < e.getLength(); i += 1) {
                num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
            }
            // recursive call
            return qrPolynomial(num, 0).mod(e);
        };
        return _this;
    }
    ;
    //---------------------------------------------------------------------
    // QRRSBlock
    //---------------------------------------------------------------------
    var QRRSBlock = function () {
        var RS_BLOCK_TABLE = [
            // L
            // M
            // Q
            // H
            // 1
            [1, 26, 19],
            [1, 26, 16],
            [1, 26, 13],
            [1, 26, 9],
            // 2
            [1, 44, 34],
            [1, 44, 28],
            [1, 44, 22],
            [1, 44, 16],
            // 3
            [1, 70, 55],
            [1, 70, 44],
            [2, 35, 17],
            [2, 35, 13],
            // 4
            [1, 100, 80],
            [2, 50, 32],
            [2, 50, 24],
            [4, 25, 9],
            // 5
            [1, 134, 108],
            [2, 67, 43],
            [2, 33, 15, 2, 34, 16],
            [2, 33, 11, 2, 34, 12],
            // 6
            [2, 86, 68],
            [4, 43, 27],
            [4, 43, 19],
            [4, 43, 15],
            // 7
            [2, 98, 78],
            [4, 49, 31],
            [2, 32, 14, 4, 33, 15],
            [4, 39, 13, 1, 40, 14],
            // 8
            [2, 121, 97],
            [2, 60, 38, 2, 61, 39],
            [4, 40, 18, 2, 41, 19],
            [4, 40, 14, 2, 41, 15],
            // 9
            [2, 146, 116],
            [3, 58, 36, 2, 59, 37],
            [4, 36, 16, 4, 37, 17],
            [4, 36, 12, 4, 37, 13],
            // 10
            [2, 86, 68, 2, 87, 69],
            [4, 69, 43, 1, 70, 44],
            [6, 43, 19, 2, 44, 20],
            [6, 43, 15, 2, 44, 16],
            // 11
            [4, 101, 81],
            [1, 80, 50, 4, 81, 51],
            [4, 50, 22, 4, 51, 23],
            [3, 36, 12, 8, 37, 13],
            // 12
            [2, 116, 92, 2, 117, 93],
            [6, 58, 36, 2, 59, 37],
            [4, 46, 20, 6, 47, 21],
            [7, 42, 14, 4, 43, 15],
            // 13
            [4, 133, 107],
            [8, 59, 37, 1, 60, 38],
            [8, 44, 20, 4, 45, 21],
            [12, 33, 11, 4, 34, 12],
            // 14
            [3, 145, 115, 1, 146, 116],
            [4, 64, 40, 5, 65, 41],
            [11, 36, 16, 5, 37, 17],
            [11, 36, 12, 5, 37, 13],
            // 15
            [5, 109, 87, 1, 110, 88],
            [5, 65, 41, 5, 66, 42],
            [5, 54, 24, 7, 55, 25],
            [11, 36, 12, 7, 37, 13],
            // 16
            [5, 122, 98, 1, 123, 99],
            [7, 73, 45, 3, 74, 46],
            [15, 43, 19, 2, 44, 20],
            [3, 45, 15, 13, 46, 16],
            // 17
            [1, 135, 107, 5, 136, 108],
            [10, 74, 46, 1, 75, 47],
            [1, 50, 22, 15, 51, 23],
            [2, 42, 14, 17, 43, 15],
            // 18
            [5, 150, 120, 1, 151, 121],
            [9, 69, 43, 4, 70, 44],
            [17, 50, 22, 1, 51, 23],
            [2, 42, 14, 19, 43, 15],
            // 19
            [3, 141, 113, 4, 142, 114],
            [3, 70, 44, 11, 71, 45],
            [17, 47, 21, 4, 48, 22],
            [9, 39, 13, 16, 40, 14],
            // 20
            [3, 135, 107, 5, 136, 108],
            [3, 67, 41, 13, 68, 42],
            [15, 54, 24, 5, 55, 25],
            [15, 43, 15, 10, 44, 16],
            // 21
            [4, 144, 116, 4, 145, 117],
            [17, 68, 42],
            [17, 50, 22, 6, 51, 23],
            [19, 46, 16, 6, 47, 17],
            // 22
            [2, 139, 111, 7, 140, 112],
            [17, 74, 46],
            [7, 54, 24, 16, 55, 25],
            [34, 37, 13],
            // 23
            [4, 151, 121, 5, 152, 122],
            [4, 75, 47, 14, 76, 48],
            [11, 54, 24, 14, 55, 25],
            [16, 45, 15, 14, 46, 16],
            // 24
            [6, 147, 117, 4, 148, 118],
            [6, 73, 45, 14, 74, 46],
            [11, 54, 24, 16, 55, 25],
            [30, 46, 16, 2, 47, 17],
            // 25
            [8, 132, 106, 4, 133, 107],
            [8, 75, 47, 13, 76, 48],
            [7, 54, 24, 22, 55, 25],
            [22, 45, 15, 13, 46, 16],
            // 26
            [10, 142, 114, 2, 143, 115],
            [19, 74, 46, 4, 75, 47],
            [28, 50, 22, 6, 51, 23],
            [33, 46, 16, 4, 47, 17],
            // 27
            [8, 152, 122, 4, 153, 123],
            [22, 73, 45, 3, 74, 46],
            [8, 53, 23, 26, 54, 24],
            [12, 45, 15, 28, 46, 16],
            // 28
            [3, 147, 117, 10, 148, 118],
            [3, 73, 45, 23, 74, 46],
            [4, 54, 24, 31, 55, 25],
            [11, 45, 15, 31, 46, 16],
            // 29
            [7, 146, 116, 7, 147, 117],
            [21, 73, 45, 7, 74, 46],
            [1, 53, 23, 37, 54, 24],
            [19, 45, 15, 26, 46, 16],
            // 30
            [5, 145, 115, 10, 146, 116],
            [19, 75, 47, 10, 76, 48],
            [15, 54, 24, 25, 55, 25],
            [23, 45, 15, 25, 46, 16],
            // 31
            [13, 145, 115, 3, 146, 116],
            [2, 74, 46, 29, 75, 47],
            [42, 54, 24, 1, 55, 25],
            [23, 45, 15, 28, 46, 16],
            // 32
            [17, 145, 115],
            [10, 74, 46, 23, 75, 47],
            [10, 54, 24, 35, 55, 25],
            [19, 45, 15, 35, 46, 16],
            // 33
            [17, 145, 115, 1, 146, 116],
            [14, 74, 46, 21, 75, 47],
            [29, 54, 24, 19, 55, 25],
            [11, 45, 15, 46, 46, 16],
            // 34
            [13, 145, 115, 6, 146, 116],
            [14, 74, 46, 23, 75, 47],
            [44, 54, 24, 7, 55, 25],
            [59, 46, 16, 1, 47, 17],
            // 35
            [12, 151, 121, 7, 152, 122],
            [12, 75, 47, 26, 76, 48],
            [39, 54, 24, 14, 55, 25],
            [22, 45, 15, 41, 46, 16],
            // 36
            [6, 151, 121, 14, 152, 122],
            [6, 75, 47, 34, 76, 48],
            [46, 54, 24, 10, 55, 25],
            [2, 45, 15, 64, 46, 16],
            // 37
            [17, 152, 122, 4, 153, 123],
            [29, 74, 46, 14, 75, 47],
            [49, 54, 24, 10, 55, 25],
            [24, 45, 15, 46, 46, 16],
            // 38
            [4, 152, 122, 18, 153, 123],
            [13, 74, 46, 32, 75, 47],
            [48, 54, 24, 14, 55, 25],
            [42, 45, 15, 32, 46, 16],
            // 39
            [20, 147, 117, 4, 148, 118],
            [40, 75, 47, 7, 76, 48],
            [43, 54, 24, 22, 55, 25],
            [10, 45, 15, 67, 46, 16],
            // 40
            [19, 148, 118, 6, 149, 119],
            [18, 75, 47, 31, 76, 48],
            [34, 54, 24, 34, 55, 25],
            [20, 45, 15, 61, 46, 16]
        ];
        var qrRSBlock = function (totalCount, dataCount) {
            var _this = {};
            _this.totalCount = totalCount;
            _this.dataCount = dataCount;
            return _this;
        };
        var _this = {};
        var getRsBlockTable = function (typeNumber, errorCorrectionLevel) {
            switch (errorCorrectionLevel) {
                case QRErrorCorrectionLevel.L:
                    return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
                case QRErrorCorrectionLevel.M:
                    return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
                case QRErrorCorrectionLevel.Q:
                    return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
                case QRErrorCorrectionLevel.H:
                    return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
                default:
                    return undefined;
            }
        };
        _this.getRSBlocks = function (typeNumber, errorCorrectionLevel) {
            var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
            if (typeof rsBlock == 'undefined') {
                throw 'bad rs block @ typeNumber:' + typeNumber +
                    '/errorCorrectionLevel:' + errorCorrectionLevel;
            }
            var length = rsBlock.length / 3;
            var list = [];
            for (var i = 0; i < length; i += 1) {
                var count = rsBlock[i * 3 + 0];
                var totalCount = rsBlock[i * 3 + 1];
                var dataCount = rsBlock[i * 3 + 2];
                for (var j = 0; j < count; j += 1) {
                    list.push(qrRSBlock(totalCount, dataCount));
                }
            }
            return list;
        };
        return _this;
    }();
    //---------------------------------------------------------------------
    // qrBitBuffer
    //---------------------------------------------------------------------
    var qrBitBuffer = function () {
        var _buffer = [];
        var _length = 0;
        var _this = {};
        _this.getBuffer = function () {
            return _buffer;
        };
        _this.getAt = function (index) {
            var bufIndex = Math.floor(index / 8);
            return ((_buffer[bufIndex] >>> (7 - index % 8)) & 1) == 1;
        };
        _this.put = function (num, length) {
            for (var i = 0; i < length; i += 1) {
                _this.putBit(((num >>> (length - i - 1)) & 1) == 1);
            }
        };
        _this.getLengthInBits = function () {
            return _length;
        };
        _this.putBit = function (bit) {
            var bufIndex = Math.floor(_length / 8);
            if (_buffer.length <= bufIndex) {
                _buffer.push(0);
            }
            if (bit) {
                _buffer[bufIndex] |= (0x80 >>> (_length % 8));
            }
            _length += 1;
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // qrNumber
    //---------------------------------------------------------------------
    var qrNumber = function (data) {
        var _mode = QRMode.MODE_NUMBER;
        var _data = data;
        var _this = {};
        _this.getMode = function () {
            return _mode;
        };
        _this.getLength = function (buffer) {
            return _data.length;
        };
        _this.write = function (buffer) {
            var data = _data;
            var i = 0;
            while (i + 2 < data.length) {
                buffer.put(strToNum(data.substring(i, i + 3)), 10);
                i += 3;
            }
            if (i < data.length) {
                if (data.length - i == 1) {
                    buffer.put(strToNum(data.substring(i, i + 1)), 4);
                }
                else if (data.length - i == 2) {
                    buffer.put(strToNum(data.substring(i, i + 2)), 7);
                }
            }
        };
        var strToNum = function (s) {
            var num = 0;
            for (var i = 0; i < s.length; i += 1) {
                num = num * 10 + chatToNum(s.charAt(i));
            }
            return num;
        };
        var chatToNum = function (c) {
            if ('0' <= c && c <= '9') {
                return c.charCodeAt(0) - '0'.charCodeAt(0);
            }
            throw 'illegal char :' + c;
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // qrAlphaNum
    //---------------------------------------------------------------------
    var qrAlphaNum = function (data) {
        var _mode = QRMode.MODE_ALPHA_NUM;
        var _data = data;
        var _this = {};
        _this.getMode = function () {
            return _mode;
        };
        _this.getLength = function (buffer) {
            return _data.length;
        };
        _this.write = function (buffer) {
            var s = _data;
            var i = 0;
            while (i + 1 < s.length) {
                buffer.put(getCode(s.charAt(i)) * 45 +
                    getCode(s.charAt(i + 1)), 11);
                i += 2;
            }
            if (i < s.length) {
                buffer.put(getCode(s.charAt(i)), 6);
            }
        };
        var getCode = function (c) {
            if ('0' <= c && c <= '9') {
                return c.charCodeAt(0) - '0'.charCodeAt(0);
            }
            else if ('A' <= c && c <= 'Z') {
                return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
            }
            else {
                switch (c) {
                    case ' ': return 36;
                    case '$': return 37;
                    case '%': return 38;
                    case '*': return 39;
                    case '+': return 40;
                    case '-': return 41;
                    case '.': return 42;
                    case '/': return 43;
                    case ':': return 44;
                    default:
                        throw 'illegal char :' + c;
                }
            }
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // qr8BitByte
    //---------------------------------------------------------------------
    var qr8BitByte = function (data) {
        var _mode = QRMode.MODE_8BIT_BYTE;
        var _data = data;
        var _bytes = qrcode.stringToBytes(data);
        var _this = {};
        _this.getMode = function () {
            return _mode;
        };
        _this.getLength = function (buffer) {
            return _bytes.length;
        };
        _this.write = function (buffer) {
            for (var i = 0; i < _bytes.length; i += 1) {
                buffer.put(_bytes[i], 8);
            }
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // qrKanji
    //---------------------------------------------------------------------
    var qrKanji = function (data) {
        var _mode = QRMode.MODE_KANJI;
        var _data = data;
        var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
        if (!stringToBytes) {
            throw 'sjis not supported.';
        }
        !function (c, code) {
            // self test for sjis support.
            var test = stringToBytes(c);
            if (test.length != 2 || ((test[0] << 8) | test[1]) != code) {
                throw 'sjis not supported.';
            }
        }('\u53cb', 0x9746);
        var _bytes = stringToBytes(data);
        var _this = {};
        _this.getMode = function () {
            return _mode;
        };
        _this.getLength = function (buffer) {
            return ~~(_bytes.length / 2);
        };
        _this.write = function (buffer) {
            var data = _bytes;
            var i = 0;
            while (i + 1 < data.length) {
                var c = ((0xff & data[i]) << 8) | (0xff & data[i + 1]);
                if (0x8140 <= c && c <= 0x9FFC) {
                    c -= 0x8140;
                }
                else if (0xE040 <= c && c <= 0xEBBF) {
                    c -= 0xC140;
                }
                else {
                    throw 'illegal char at ' + (i + 1) + '/' + c;
                }
                c = ((c >>> 8) & 0xff) * 0xC0 + (c & 0xff);
                buffer.put(c, 13);
                i += 2;
            }
            if (i < data.length) {
                throw 'illegal char at ' + (i + 1);
            }
        };
        return _this;
    };
    //=====================================================================
    // GIF Support etc.
    //
    //---------------------------------------------------------------------
    // byteArrayOutputStream
    //---------------------------------------------------------------------
    var byteArrayOutputStream = function () {
        var _bytes = [];
        var _this = {};
        _this.writeByte = function (b) {
            _bytes.push(b & 0xff);
        };
        _this.writeShort = function (i) {
            _this.writeByte(i);
            _this.writeByte(i >>> 8);
        };
        _this.writeBytes = function (b, off, len) {
            off = off || 0;
            len = len || b.length;
            for (var i = 0; i < len; i += 1) {
                _this.writeByte(b[i + off]);
            }
        };
        _this.writeString = function (s) {
            for (var i = 0; i < s.length; i += 1) {
                _this.writeByte(s.charCodeAt(i));
            }
        };
        _this.toByteArray = function () {
            return _bytes;
        };
        _this.toString = function () {
            var s = '';
            s += '[';
            for (var i = 0; i < _bytes.length; i += 1) {
                if (i > 0) {
                    s += ',';
                }
                s += _bytes[i];
            }
            s += ']';
            return s;
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // base64EncodeOutputStream
    //---------------------------------------------------------------------
    var base64EncodeOutputStream = function () {
        var _buffer = 0;
        var _buflen = 0;
        var _length = 0;
        var _base64 = '';
        var _this = {};
        var writeEncoded = function (b) {
            _base64 += String.fromCharCode(encode(b & 0x3f));
        };
        var encode = function (n) {
            if (n < 0) {
                // error.
            }
            else if (n < 26) {
                return 0x41 + n;
            }
            else if (n < 52) {
                return 0x61 + (n - 26);
            }
            else if (n < 62) {
                return 0x30 + (n - 52);
            }
            else if (n == 62) {
                return 0x2b;
            }
            else if (n == 63) {
                return 0x2f;
            }
            throw 'n:' + n;
        };
        _this.writeByte = function (n) {
            _buffer = (_buffer << 8) | (n & 0xff);
            _buflen += 8;
            _length += 1;
            while (_buflen >= 6) {
                writeEncoded(_buffer >>> (_buflen - 6));
                _buflen -= 6;
            }
        };
        _this.flush = function () {
            if (_buflen > 0) {
                writeEncoded(_buffer << (6 - _buflen));
                _buffer = 0;
                _buflen = 0;
            }
            if (_length % 3 != 0) {
                // padding
                var padlen = 3 - _length % 3;
                for (var i = 0; i < padlen; i += 1) {
                    _base64 += '=';
                }
            }
        };
        _this.toString = function () {
            return _base64;
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // base64DecodeInputStream
    //---------------------------------------------------------------------
    var base64DecodeInputStream = function (str) {
        var _str = str;
        var _pos = 0;
        var _buffer = 0;
        var _buflen = 0;
        var _this = {};
        _this.read = function () {
            while (_buflen < 8) {
                if (_pos >= _str.length) {
                    if (_buflen == 0) {
                        return -1;
                    }
                    throw 'unexpected end of file./' + _buflen;
                }
                var c = _str.charAt(_pos);
                _pos += 1;
                if (c == '=') {
                    _buflen = 0;
                    return -1;
                }
                else if (c.match(/^\s$/)) {
                    // ignore if whitespace.
                    continue;
                }
                _buffer = (_buffer << 6) | decode(c.charCodeAt(0));
                _buflen += 6;
            }
            var n = (_buffer >>> (_buflen - 8)) & 0xff;
            _buflen -= 8;
            return n;
        };
        var decode = function (c) {
            if (0x41 <= c && c <= 0x5a) {
                return c - 0x41;
            }
            else if (0x61 <= c && c <= 0x7a) {
                return c - 0x61 + 26;
            }
            else if (0x30 <= c && c <= 0x39) {
                return c - 0x30 + 52;
            }
            else if (c == 0x2b) {
                return 62;
            }
            else if (c == 0x2f) {
                return 63;
            }
            else {
                throw 'c:' + c;
            }
        };
        return _this;
    };
    //---------------------------------------------------------------------
    // gifImage (B/W)
    //---------------------------------------------------------------------
    var gifImage = function (width, height) {
        var _width = width;
        var _height = height;
        var _data = new Array(width * height);
        var _this = {};
        _this.setPixel = function (x, y, pixel) {
            _data[y * _width + x] = pixel;
        };
        _this.write = function (out) {
            //---------------------------------
            // GIF Signature
            out.writeString('GIF87a');
            //---------------------------------
            // Screen Descriptor
            out.writeShort(_width);
            out.writeShort(_height);
            out.writeByte(0x80); // 2bit
            out.writeByte(0);
            out.writeByte(0);
            //---------------------------------
            // Global Color Map
            // black
            out.writeByte(0x00);
            out.writeByte(0x00);
            out.writeByte(0x00);
            // white
            out.writeByte(0xff);
            out.writeByte(0xff);
            out.writeByte(0xff);
            //---------------------------------
            // Image Descriptor
            out.writeString(',');
            out.writeShort(0);
            out.writeShort(0);
            out.writeShort(_width);
            out.writeShort(_height);
            out.writeByte(0);
            //---------------------------------
            // Local Color Map
            //---------------------------------
            // Raster Data
            var lzwMinCodeSize = 2;
            var raster = getLZWRaster(lzwMinCodeSize);
            out.writeByte(lzwMinCodeSize);
            var offset = 0;
            while (raster.length - offset > 255) {
                out.writeByte(255);
                out.writeBytes(raster, offset, 255);
                offset += 255;
            }
            out.writeByte(raster.length - offset);
            out.writeBytes(raster, offset, raster.length - offset);
            out.writeByte(0x00);
            //---------------------------------
            // GIF Terminator
            out.writeString(';');
        };
        var bitOutputStream = function (out) {
            var _out = out;
            var _bitLength = 0;
            var _bitBuffer = 0;
            var _this = {};
            _this.write = function (data, length) {
                if ((data >>> length) != 0) {
                    throw 'length over';
                }
                while (_bitLength + length >= 8) {
                    _out.writeByte(0xff & ((data << _bitLength) | _bitBuffer));
                    length -= (8 - _bitLength);
                    data >>>= (8 - _bitLength);
                    _bitBuffer = 0;
                    _bitLength = 0;
                }
                _bitBuffer = (data << _bitLength) | _bitBuffer;
                _bitLength = _bitLength + length;
            };
            _this.flush = function () {
                if (_bitLength > 0) {
                    _out.writeByte(_bitBuffer);
                }
            };
            return _this;
        };
        var getLZWRaster = function (lzwMinCodeSize) {
            var clearCode = 1 << lzwMinCodeSize;
            var endCode = (1 << lzwMinCodeSize) + 1;
            var bitLength = lzwMinCodeSize + 1;
            // Setup LZWTable
            var table = lzwTable();
            for (var i = 0; i < clearCode; i += 1) {
                table.add(String.fromCharCode(i));
            }
            table.add(String.fromCharCode(clearCode));
            table.add(String.fromCharCode(endCode));
            var byteOut = byteArrayOutputStream();
            var bitOut = bitOutputStream(byteOut);
            // clear code
            bitOut.write(clearCode, bitLength);
            var dataIndex = 0;
            var s = String.fromCharCode(_data[dataIndex]);
            dataIndex += 1;
            while (dataIndex < _data.length) {
                var c = String.fromCharCode(_data[dataIndex]);
                dataIndex += 1;
                if (table.contains(s + c)) {
                    s = s + c;
                }
                else {
                    bitOut.write(table.indexOf(s), bitLength);
                    if (table.size() < 0xfff) {
                        if (table.size() == (1 << bitLength)) {
                            bitLength += 1;
                        }
                        table.add(s + c);
                    }
                    s = c;
                }
            }
            bitOut.write(table.indexOf(s), bitLength);
            // end code
            bitOut.write(endCode, bitLength);
            bitOut.flush();
            return byteOut.toByteArray();
        };
        var lzwTable = function () {
            var _map = {};
            var _size = 0;
            var _this = {};
            _this.add = function (key) {
                if (_this.contains(key)) {
                    throw 'dup key:' + key;
                }
                _map[key] = _size;
                _size += 1;
            };
            _this.size = function () {
                return _size;
            };
            _this.indexOf = function (key) {
                return _map[key];
            };
            _this.contains = function (key) {
                return typeof _map[key] != 'undefined';
            };
            return _this;
        };
        return _this;
    };
    var createDataURL = function (width, height, getPixel) {
        var gif = gifImage(width, height);
        for (var y = 0; y < height; y += 1) {
            for (var x = 0; x < width; x += 1) {
                gif.setPixel(x, y, getPixel(x, y));
            }
        }
        var b = byteArrayOutputStream();
        gif.write(b);
        var base64 = base64EncodeOutputStream();
        var bytes = b.toByteArray();
        for (var i = 0; i < bytes.length; i += 1) {
            base64.writeByte(bytes[i]);
        }
        base64.flush();
        return 'data:image/gif;base64,' + base64;
    };
    //---------------------------------------------------------------------
    // returns qrcode function.
    return qrcode;
}();
// multibyte support
!function () {
    qrcode.stringToBytesFuncs['UTF-8'] = function (s) {
        // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
        function toUTF8Array(str) {
            var utf8 = [];
            for (var i = 0; i < str.length; i++) {
                var charcode = str.charCodeAt(i);
                if (charcode < 0x80)
                    utf8.push(charcode);
                else if (charcode < 0x800) {
                    utf8.push(0xc0 | (charcode >> 6), 0x80 | (charcode & 0x3f));
                }
                else if (charcode < 0xd800 || charcode >= 0xe000) {
                    utf8.push(0xe0 | (charcode >> 12), 0x80 | ((charcode >> 6) & 0x3f), 0x80 | (charcode & 0x3f));
                }
                // surrogate pair
                else {
                    i++;
                    // UTF-16 encodes 0x10000-0x10FFFF by
                    // subtracting 0x10000 and splitting the
                    // 20 bits of 0x0-0xFFFFF into two halves
                    charcode = 0x10000 + (((charcode & 0x3ff) << 10)
                        | (str.charCodeAt(i) & 0x3ff));
                    utf8.push(0xf0 | (charcode >> 18), 0x80 | ((charcode >> 12) & 0x3f), 0x80 | ((charcode >> 6) & 0x3f), 0x80 | (charcode & 0x3f));
                }
            }
            return utf8;
        }
        return toUTF8Array(s);
    };
}();
(function (factory) {
    const instance = factory();
    globalThis.qrcode = instance;
    if (typeof define === 'function' && define.amd) {
        define([], function () { return instance; });
    }
}(function () {
    return qrcode;
}));
exports.default = qrcode;

};
__mods["color.js"] = function(require, module, exports){
"use strict";
// 颜色工具：OKLCH / 色调（tone）调色板、Material 3 风格的配色方案、封面分析、卡片配色。
// 纯逻辑模块：import 时不访问 DOM；只有 analyzeCover 在被调用时才创建 canvas。
Object.defineProperty(exports, "__esModule", { value: true });
exports.FALLBACK_SEED = void 0;
exports.hexToRgb = hexToRgb;
exports.rgbToHex = rgbToHex;
exports.hexToOklch = hexToOklch;
exports.toneHex = toneHex;
exports.palette = palette;
exports.makeScheme = makeScheme;
exports.luminance = luminance;
exports.contrast = contrast;
exports.ensureContrast = ensureContrast;
exports.withAlpha = withAlpha;
exports.hueDistance = hueDistance;
exports.toneOf = toneOf;
exports.resolveDark = resolveDark;
exports.analyzePixels = analyzePixels;
exports.analyzeCover = analyzeCover;
exports.cardPalette = cardPalette;
exports.FALLBACK_SEED = '#5DAEE6';
/* ------------------------------------------------------------------ */
/* sRGB / OKLab 基础转换                                               */
/* ------------------------------------------------------------------ */
const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const gam = c => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
// 8 位通道 → 线性值的查找表（封面分析要处理 9216 个像素）
const LIN_TABLE = Array.from({ length: 256 }, (_, i) => lin(i / 255));
const toDeg = rad => ((rad * 180 / Math.PI) % 360 + 360) % 360;
/** '#RRGGBB'（也接受 '#RGB' 和不带 # 的写法）→ [r, g, b]，0–255。非法输入抛 RangeError。 */
function hexToRgb(hex) {
    let h = String(hex).trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(h))
        h = h.replace(/./g, '$&$&');
    if (!/^[0-9a-f]{6}$/i.test(h))
        throw new RangeError(`Invalid hex colour: ${hex}`);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** [r, g, b]（0–255，可为小数/越界）→ '#RRGGBB'（大写）。 */
function rgbToHex(rgb) {
    return '#' + rgb
        .map(v => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0'))
        .join('').toUpperCase();
}
/** 0–255 的 sRGB 通道 → OKLab [L, a, b]（Björn Ottosson 矩阵）。 */
function rgbToOklab(r, g, b) {
    const lr = LIN_TABLE[r], lg = LIN_TABLE[g], lb = LIN_TABLE[b];
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    ];
}
/** OKLab → 线性 sRGB（不裁剪，可能越界）。 */
function oklabToLinear(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
}
/** OKLCH（H 为角度）→ 线性 sRGB。 */
function okToLinear(L, C, H) {
    const rad = H * Math.PI / 180;
    return oklabToLinear(L, C * Math.cos(rad), C * Math.sin(rad));
}
/** 线性 sRGB → '#RRGGBB'：先裁剪到 0–1，再做 gamma 编码。 */
function linearToHex(rgb) {
    return '#' + rgb
        .map(v => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0'))
        .join('').toUpperCase();
}
/** '#RRGGBB' → { L, C, H }：OKLab 亮度 0–1，彩度，色相角度 0–360。 */
function hexToOklch(hex) {
    const [L, a, b] = rgbToOklab(...hexToRgb(hex));
    return { L, C: Math.hypot(a, b), H: toDeg(Math.atan2(b, a)) };
}
/* ------------------------------------------------------------------ */
/* 色调（tone）调色板                                                  */
/* ------------------------------------------------------------------ */
// 色调 T（0–100）= CIELAB L*：先换成亮度 Y，再取立方根得到 OKLab 的 L
const Yof = T => T > 8 ? ((T + 16) / 116) ** 3 : T / 903.3;
/**
 * 在色相 H、最大彩度 C 内，取色调为 T 的 sRGB 颜色。
 * 对彩度做 30 步二分，找出该亮度下仍在 sRGB 色域内的最大彩度。
 */
function toneHex(H, C, T) {
    const L = Math.cbrt(Yof(T));
    let lo = 0, hi = C;
    for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        const rgb = okToLinear(L, mid, H);
        if (rgb.every(v => v >= -1e-4 && v <= 1 + 1e-4))
            lo = mid;
        else
            hi = mid;
    }
    return linearToHex(okToLinear(L, lo, H));
}
/** 固定 H、C 的调色板：返回 (T) => hex，每个色调只算一次。 */
function palette(H, C) {
    const cache = new Map();
    return T => {
        let hex = cache.get(T);
        if (hex === undefined) {
            hex = toneHex(H, C, T);
            cache.set(T, hex);
        }
        return hex;
    };
}
/* ------------------------------------------------------------------ */
/* 配色方案                                                            */
/* ------------------------------------------------------------------ */
// 每种风格：p/s/t/n/nv 各调色板的最大彩度，tHue 是第三色（tertiary）的色相偏移
const VARIANTS = {
    tonal: () => ({ p: 0.09, s: 0.035, t: 0.055, tHue: 60, n: 0.010, nv: 0.020 }),
    content: seed => {
        const n = Math.min(seed.C / 10, 0.02);
        return { p: seed.C, s: 0.035, t: seed.C * 0.55, tHue: 40, n, nv: n + 0.01 };
    },
    vibrant: () => ({ p: 0.40, s: 0.06, t: 0.08, tHue: 50, n: 0.018, nv: 0.026 }),
    mono: () => ({ p: 0, s: 0, t: 0, tHue: 0, n: 0, nv: 0 }),
};
// [角色, 调色板, 浅色模式色调, 深色模式色调]
const ROLES = [
    ['primary', 'p', 40, 80], ['onPrimary', 'p', 100, 20],
    ['primaryContainer', 'p', 90, 30], ['onPrimaryContainer', 'p', 30, 90],
    ['secondary', 's', 40, 80], ['secondaryContainer', 's', 90, 30], ['onSecondaryContainer', 's', 10, 90],
    ['tertiary', 't', 40, 80], ['tertiaryContainer', 't', 90, 30], ['onTertiaryContainer', 't', 30, 90],
    ['surface', 'n', 98, 6], ['surfaceContainerLowest', 'n', 100, 4], ['surfaceContainerLow', 'n', 96, 10],
    ['surfaceContainer', 'n', 94, 12], ['surfaceContainerHigh', 'n', 92, 17],
    ['surfaceContainerHighest', 'n', 90, 22], ['onSurface', 'n', 10, 90],
    ['onSurfaceVariant', 'nv', 30, 80], ['outline', 'nv', 50, 60], ['outlineVariant', 'nv', 80, 30],
    ['inverseSurface', 'n', 20, 90], ['inverseOnSurface', 'n', 95, 20], ['inversePrimary', 'p', 80, 40],
];
/**
 * 由种子色生成浅色/深色两套角色色。
 * 返回 { seedHex, seed:{L,C,H}, p, s, t, n, nv, light, dark }，p/s/t/n/nv 是 palette()。
 * 未知的 variant 按 'content' 处理。
 */
function makeScheme(seedHex, variant = 'content') {
    const seed = hexToOklch(seedHex);
    const H = seed.C < 0.015 ? 250 : seed.H; // 几乎无彩的种子色：色相固定为蓝
    const v = (VARIANTS[variant] ?? VARIANTS.content)(seed);
    const pals = {
        p: palette(H, v.p),
        s: palette(H, v.s),
        t: palette(H + v.tHue, v.t),
        n: palette(H, v.n),
        nv: palette(H, v.nv),
    };
    const light = {}, dark = {};
    for (const [role, key, lightTone, darkTone] of ROLES) {
        light[role] = pals[key](lightTone);
        dark[role] = pals[key](darkTone);
    }
    return { seedHex, seed, ...pals, light, dark };
}
/* ------------------------------------------------------------------ */
/* 对比度                                                              */
/* ------------------------------------------------------------------ */
/** WCAG 相对亮度 0–1。 */
function luminance(hex) {
    const [r, g, b] = hexToRgb(hex);
    return 0.2126 * LIN_TABLE[r] + 0.7152 * LIN_TABLE[g] + 0.0722 * LIN_TABLE[b];
}
/** WCAG 对比度 1–21。 */
function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/**
 * 从 tone 起沿 dir（+1 变亮 / -1 变暗）每次走 2 个色调，
 * 直到 pal(tone) 对 bgHex 的对比度 ≥ min，或色调走到 0/100。返回那个颜色的 hex。
 */
function ensureContrast(pal, tone, bgHex, min, dir) {
    const step = dir < 0 ? -2 : 2;
    let t = Math.min(100, Math.max(0, tone));
    let hex = pal(t);
    while (contrast(hex, bgHex) < min && t > 0 && t < 100) {
        t = Math.min(100, Math.max(0, t + step));
        hex = pal(t);
    }
    return hex;
}
/** '#RRGGBB' + 透明度 → 'rgba(r, g, b, a)'。 */
function withAlpha(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
}
/** 两个色相角（度）的最短距离，0–180。 */
function hueDistance(h1, h2) {
    const d = Math.abs(h1 - h2) % 360;
    return d > 180 ? 360 - d : d;
}
/* ------------------------------------------------------------------ */
/* 色调与明暗                                                          */
/* ------------------------------------------------------------------ */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/**
 * 颜色的色调：CIELAB L*（0–100），与 palette() / toneHex() 的色调同一标尺。
 * 灰色两者完全一致；有彩色时 toneHex 的色调是近似值，量出来的 L* 最多差几个点。
 * @param {string} hex '#RRGGBB'
 * @returns {number}
 */
function toneOf(hex) {
    const Y = luminance(hex);
    return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y;
}
/**
 * 卡片用深色还是浅色背景。'dark' → true，'light' → false，
 * 'auto'（以及 undefined 等其它值）→ 跟随封面平均亮度：meanL < 0.5 用深色。
 * @param {'auto'|'light'|'dark'|undefined} mode
 * @param {number} meanL 封面的 OKLab 平均亮度，0–1
 * @returns {boolean}
 */
function resolveDark(mode, meanL) {
    if (mode === 'dark')
        return true;
    if (mode === 'light')
        return false;
    return meanL < 0.5;
}
/* ------------------------------------------------------------------ */
/* 封面分析：色板、强调色、平均亮度、视觉重心、上下边缘色              */
/* ------------------------------------------------------------------ */
/**
 * @typedef {object} Swatch 封面里的一块真实颜色（聚类中心，不是色相桶的平均）
 * @property {string} hex    '#RRGGBB'
 * @property {number} L      OKLab 亮度 0–1
 * @property {number} C      OKLab 彩度
 * @property {number} H      色相角度 0–360
 * @property {number} share  占有效像素的比例 0–1
 * @property {'base'|'accent'|'vivid'|'neutral'} role
 *   base 面积最大的颜色（可以是黑、白、灰）；accent 最醒目且与 base 明显不同的颜色；
 *   vivid 其它有彩色；neutral 与 base 明显不同的大块无彩色（蓝封面上的奶白人物、白色边框）
 */
/**
 * @typedef {object} CoverAnalysis
 * @property {Swatch[]} swatches 1–6 个，swatches[0] 是 base
 * @property {number} defaultIndex 应用默认选中的色块下标
 * @property {string|null} accent '#RRGGBB'；封面上没有可作强调色的颜色时为 null
 * @property {number} meanL 封面的 OKLab 平均亮度 0–1
 * @property {{x: number, y: number}} focus 视觉重心，各 0–1
 * @property {{top: string, bottom: string}} edges 上、下各 6% 行的平均颜色
 */
const SAMPLE_SIZE = 96;
const OPAQUE_ALPHA = 200; // alpha 低于它的像素不参与任何统计
const MAX_CLUSTERS = 12;
const SEED_STOP_DIST = 0.03; // 最远的像素离已有聚类中心不足这个距离就不再增加聚类
const KMEANS_ITERATIONS = 10;
const MERGE_DIST = 0.05; // 距离小于它的两个聚类合并
const VIVID_CHROMA = 0.04; // 彩度不低于它算有彩色
const VIVID_SHARE = 0.006;
const ACCENT_MIN_DIST = 0.15; // 强调色与 base 的最小距离
const SWATCH_MIN_DIST = 0.12; // 色块之间的最小距离
const MAX_SWATCHES = 6;
const NEUTRAL_SHARE = 0.05;
const NEUTRAL_MIN_DIST = 0.25; // 无彩色块与 base 的最小距离
const EDGE_FRACTION = 0.06; // 上下边缘色、视觉重心的边缘降权都用 6%
const labDist2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
const labDist = (p, q) => Math.sqrt(labDist2(p, q));
/** 封面解析失败时的分析结果：只有一个 FALLBACK_SEED 色块。每次返回新对象。 */
function fallbackAnalysis() {
    const { L, C, H } = hexToOklch(exports.FALLBACK_SEED);
    return {
        swatches: [{ hex: exports.FALLBACK_SEED, L, C, H, share: 1, role: 'base' }],
        defaultIndex: 0,
        accent: null,
        meanL: 0.5,
        focus: { x: 0.5, y: 0.5 },
        edges: { top: exports.FALLBACK_SEED, bottom: exports.FALLBACK_SEED },
    };
}
/**
 * OKLab 空间里的 k-means。用最远点选种子，所以面积很小但颜色很不同的东西
 * （黑底上的金色头盔）也会有自己的聚类。返回按面积从大到小排列的聚类。
 * @param {number[][]} labs 有效像素的 [L, a, b]
 * @returns {{lab: number[], share: number}[]}
 */
function clusterColours(labs) {
    const mean = [0, 1, 2].map(k => labs.reduce((sum, p) => sum + p[k], 0) / labs.length);
    let centres = [mean];
    const nearest = labs.map(p => labDist2(p, mean));
    while (centres.length < MAX_CLUSTERS) {
        let far = 0;
        for (let i = 1; i < labs.length; i++)
            if (nearest[i] > nearest[far])
                far = i;
        if (nearest[far] < SEED_STOP_DIST ** 2)
            break;
        centres.push(labs[far].slice());
        for (let i = 0; i < labs.length; i++)
            nearest[i] = Math.min(nearest[i], labDist2(labs[i], labs[far]));
    }
    const assign = new Int16Array(labs.length);
    for (let iter = 0; iter < KMEANS_ITERATIONS; iter++) {
        const sums = centres.map(() => [0, 0, 0, 0]);
        labs.forEach((p, i) => {
            let best = 0, bestD = Infinity;
            centres.forEach((c, j) => {
                const d = labDist2(p, c);
                if (d < bestD) {
                    bestD = d;
                    best = j;
                }
            });
            assign[i] = best;
            const s = sums[best];
            s[0] += p[0];
            s[1] += p[1];
            s[2] += p[2];
            s[3]++;
        });
        centres = centres.map((c, j) => {
            const [l, a, b, n] = sums[j];
            return n ? [l / n, a / n, b / n] : c;
        });
    }
    const clusters = centres.map(lab => ({ lab, n: 0 }));
    for (const j of assign)
        clusters[j].n++;
    const alive = clusters.filter(c => c.n > 0);
    // 合并过近的聚类（按面积加权），每合并一次从头再找
    for (let pair = findCloseClusters(alive); pair; pair = findCloseClusters(alive)) {
        const [i, j] = pair;
        const a = alive[i], b = alive[j], n = a.n + b.n;
        a.lab = a.lab.map((v, k) => (v * a.n + b.lab[k] * b.n) / n);
        a.n = n;
        alive.splice(j, 1);
    }
    return alive
        .map(c => ({ lab: c.lab, share: c.n / labs.length }))
        .sort((p, q) => q.share - p.share);
}
/** 第一对距离小于 MERGE_DIST 的聚类下标 [i, j]，没有则 null。 */
function findCloseClusters(clusters) {
    for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
            if (labDist(clusters[i].lab, clusters[j].lab) < MERGE_DIST)
                return [i, j];
        }
    }
    return null;
}
/**
 * 视觉重心：每个像素的权重 = 2×与 7×7 邻域平均亮度之差（局部对比）
 * + 与整张图平均 a/b 的距离（颜色与众不同）+ 0.6×与整张图平均亮度之差；
 * 离边框 6% 以内的像素权重 ×0.3。只取权重最高的 10% 做加权平均。
 * @param {(number[]|null)[]} labs 按像素顺序，透明像素为 null
 * @returns {{x: number, y: number}} 各 0–1；整张图没有任何起伏时返回正中
 */
function visualFocus(labs, size, meanL) {
    const opaque = labs.filter(Boolean);
    const meanA = opaque.reduce((sum, p) => sum + p[1], 0) / opaque.length;
    const meanB = opaque.reduce((sum, p) => sum + p[2], 0) / opaque.length;
    const weights = new Float64Array(labs.length);
    for (let i = 0; i < labs.length; i++) {
        const lab = labs[i];
        if (!lab)
            continue;
        const x = i % size, y = (i - x) / size;
        let sum = 0, count = 0;
        for (let yy = Math.max(0, y - 3); yy <= Math.min(size - 1, y + 3); yy++) {
            for (let xx = Math.max(0, x - 3); xx <= Math.min(size - 1, x + 3); xx++) {
                const near = labs[yy * size + xx];
                if (near) {
                    sum += near[0];
                    count++;
                }
            }
        }
        const fx = (x + 0.5) / size, fy = (y + 0.5) / size;
        const border = Math.min(fx, 1 - fx, fy, 1 - fy) < EDGE_FRACTION ? 0.3 : 1;
        weights[i] = border * (2 * Math.abs(lab[0] - sum / count)
            + Math.hypot(lab[1] - meanA, lab[2] - meanB)
            + 0.6 * Math.abs(lab[0] - meanL));
    }
    const sorted = weights.filter((_, i) => labs[i]).sort().reverse();
    const cut = sorted[Math.floor(sorted.length * 0.1)];
    let wx = 0, wy = 0, total = 0;
    for (let i = 0; i < labs.length; i++) {
        if (!labs[i] || weights[i] < cut)
            continue;
        wx += weights[i] * ((i % size) + 0.5) / size;
        wy += weights[i] * (Math.floor(i / size) + 0.5) / size;
        total += weights[i];
    }
    return total > 1e-9 ? { x: wx / total, y: wy / total } : { x: 0.5, y: 0.5 };
}
/** 若干行（半开区间 [row0, row1)）里有效像素的平均 sRGB；一个有效像素都没有时返回 fallbackHex。 */
function meanRowsHex(rgba, size, row0, row1, fallbackHex) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = row0 * size; i < row1 * size; i++) {
        if (rgba[i * 4 + 3] < OPAQUE_ALPHA)
            continue;
        r += rgba[i * 4];
        g += rgba[i * 4 + 1];
        b += rgba[i * 4 + 2];
        n++;
    }
    return n ? rgbToHex([r / n, g / n, b / n]) : fallbackHex;
}
/**
 * 纯像素分析（确定性：同样的像素永远得到同样的结果）。
 * 把封面聚成几块真实的颜色，选出 base（面积最大）、accent（最醒目且与 base 明显不同）
 * 和最多 6 个供选择的色块，再算平均亮度、视觉重心和上下边缘色。
 * alpha < 200 的像素不参与任何统计；没有任何有效像素时返回 fallback 分析。
 *
 * defaultIndex 为 1 的条件：base 是无彩色，且不是「底」（L < 0.25 或 > 0.92 且占 ≥ 25%
 * 的纯黑 / 纯白底），有彩色合计占 ≥ 20%，并且有第二个色块；否则为 0。
 * @param {Uint8ClampedArray|Uint8Array} rgba size×size 的 RGBA 字节
 * @param {number} size 边长（像素）
 * @returns {CoverAnalysis}
 */
function analyzePixels(rgba, size) {
    const labs = Array.from({ length: size * size }, (_, i) => (rgba[i * 4 + 3] >= OPAQUE_ALPHA ? rgbToOklab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) : null));
    const opaque = labs.filter(Boolean);
    if (opaque.length === 0)
        return fallbackAnalysis();
    const clusters = clusterColours(opaque).map(({ lab, share }) => ({
        lab, share, hex: linearToHex(oklabToLinear(...lab)),
        L: lab[0], C: Math.hypot(lab[1], lab[2]), H: toDeg(Math.atan2(lab[2], lab[1])),
    }));
    const base = clusters[0];
    const score = c => Math.sqrt(c.share) * c.C * 100;
    const vivid = clusters
        .filter(c => c.C >= VIVID_CHROMA && c.share >= VIVID_SHARE)
        .sort((p, q) => score(q) - score(p));
    const accent = vivid.find(c => labDist(c.lab, base.lab) >= ACCENT_MIN_DIST) ?? null;
    const picked = [{ cluster: base, role: 'base' }];
    const add = (cluster, role) => {
        if (picked.length < MAX_SWATCHES && picked.every(p => labDist(p.cluster.lab, cluster.lab) >= SWATCH_MIN_DIST)) {
            picked.push({ cluster, role });
        }
    };
    for (const c of vivid)
        add(c, c === accent ? 'accent' : 'vivid');
    for (const c of clusters) {
        if (c.C < VIVID_CHROMA && c.share >= NEUTRAL_SHARE && labDist(c.lab, base.lab) >= NEUTRAL_MIN_DIST)
            add(c, 'neutral');
    }
    const swatches = picked.map(({ cluster: c, role }) => ({ hex: c.hex, L: c.L, C: c.C, H: c.H, share: c.share, role }));
    const vividShare = vivid.reduce((sum, c) => sum + c.share, 0);
    const isGround = (base.L < 0.25 || base.L > 0.92) && base.share >= 0.25;
    const defaultIndex = base.C < VIVID_CHROMA && !isGround && vividShare >= 0.2 && swatches.length > 1 ? 1 : 0;
    const meanL = opaque.reduce((sum, p) => sum + p[0], 0) / opaque.length;
    const edgeRows = Math.max(1, Math.round(size * EDGE_FRACTION));
    return {
        swatches,
        defaultIndex,
        accent: accent ? accent.hex : null,
        meanL,
        focus: visualFocus(labs, size, meanL),
        edges: {
            top: meanRowsHex(rgba, size, 0, edgeRows, base.hex),
            bottom: meanRowsHex(rgba, size, size - edgeRows, size, base.hex),
        },
    };
}
function makeSampleCanvas() {
    if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SAMPLE_SIZE;
        return canvas;
    }
    return new OffscreenCanvas(SAMPLE_SIZE, SAMPLE_SIZE);
}
/** 图片源的像素尺寸：<img> 用 naturalWidth，<video> 用 videoWidth，其余（canvas / ImageBitmap）用 width。 */
function sourceSize(source) {
    return [
        source.naturalWidth || source.videoWidth || source.width,
        source.naturalHeight || source.videoHeight || source.height,
    ];
}
/**
 * 分析封面。source 可以是 HTMLImageElement / HTMLCanvasElement / ImageBitmap / OffscreenCanvas 等
 * CanvasImageSource：先按 object-fit: cover 居中裁成正方形，画到 96×96，再交给 analyzePixels。
 * 画布不可用、图片未加载、尺寸为 0 或 getImageData 抛错（如跨域污染）时不抛错，返回 fallback 分析
 * （一个 FALLBACK_SEED 色块，accent null，meanL 0.5，重心居中，上下边缘色都是 FALLBACK_SEED）。
 * @param {CanvasImageSource} source
 * @returns {CoverAnalysis}
 */
function analyzeCover(source) {
    try {
        const [sw, sh] = sourceSize(source);
        if (!(sw > 0 && sh > 0))
            throw new Error('source has no size');
        const ctx = makeSampleCanvas().getContext('2d', { willReadFrequently: true });
        const side = Math.min(sw, sh); // 目标是正方形：cover 居中裁切就是取中间的正方形
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        return analyzePixels(ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data, SAMPLE_SIZE);
    }
    catch {
        return fallbackAnalysis();
    }
}
/* ------------------------------------------------------------------ */
/* 卡片配色                                                            */
/* ------------------------------------------------------------------ */
const STYLE_GAP = 0.08; // 四种风格的背景两两至少相距 ΔE 8（OKLab 欧氏距离 × 100）
const VIBRANT_TONES = [26, 76]; // 鲜明风格可用的色调范围
// 柔和风格依次试的色调。前四个是首选；最后的 36（深色）和 74（浅色）只在前面都分不开时才用到：
// 忠实在 26 附近、单色在 8 时，夹在中间放不下第三种背景。36 是深色里仍能给正文 7:1 的最高色调
const TONAL_TONES = { dark: [18, 22, 14, 26, 36], light: [88, 84, 92, 80, 74] };
const oklabOf = hex => rgbToOklab(...hexToRgb(hex));
/** hex 到 others 里每个颜色的距离的最小值（OKLab 欧氏距离）。 */
function gapTo(hex, others) {
    const lab = oklabOf(hex);
    return Math.min(...others.map(other => labDist(lab, oklabOf(other))));
}
/**
 * 按顺序在候选背景里取第一个与 others 都相距 ≥ STYLE_GAP 的；
 * 一个都没有就取「到 others 的最小距离」最大的那个（并列取靠前的）。
 */
function firstSeparated(candidates, others) {
    let best = candidates[0], bestGap = -Infinity;
    for (const hex of candidates) {
        const gap = gapTo(hex, others);
        if (gap >= STYLE_GAP)
            return hex;
        if (gap > bestGap) {
            best = hex;
            bestGap = gap;
        }
    }
    return best;
}
/** 鲜明的起始色调：这个色相彩度最高的色调（黄偏亮、蓝偏暗），再朝要求的明暗方向挪，只要彩度还有峰值的 85%。 */
function vibrantStartTone(pal, dark) {
    const [lo, hi] = VIBRANT_TONES;
    const chromaAt = tone => hexToOklch(pal(tone)).C;
    let peakTone = 50, peakChroma = 0;
    for (let t = lo; t <= hi; t += 2) {
        const c = chromaAt(t);
        if (c > peakChroma) {
            peakChroma = c;
            peakTone = t;
        }
    }
    const step = dark ? -2 : 2;
    let tone = peakTone;
    while (tone + step >= lo && tone + step <= hi && chromaAt(tone + step) >= peakChroma * 0.85)
        tone += step;
    return tone;
}
/**
 * 鲜明的候选色调：从 start 起朝 away（±2）一路走到范围尽头，再从 start 的另一边走回去。
 */
function vibrantTones(start, away) {
    const [lo, hi] = VIBRANT_TONES;
    const tones = [];
    for (let t = start; t >= lo && t <= hi; t += away)
        tones.push(t);
    for (let t = start - away; t >= lo && t <= hi; t -= away)
        tones.push(t);
    return tones;
}
/**
 * 四种风格的背景色，见 cardPalette。forced：用户固定了浅色 / 深色（不是跟随封面）。
 * 先定忠实和单色（不挪），再定柔和、最后定鲜明：后定的风格挪色调，直到与先定的每一个都相距 ΔE ≥ 8；
 * 挪遍了还不够就取离得最远的。只算到 style 需要的那一步。
 */
function cardBackground({ seed, accent, style, dark, forced }) {
    const s = hexToOklch(seed);
    const T0 = toneOf(seed);
    const seedAdj = s.C > 0.22 ? palette(s.H, 0.2)(T0) : seed; // 荧光色压到彩度 0.2，色调不变
    const content = !forced || (dark ? T0 <= 32 : T0 >= 72)
        ? seedAdj
        : palette(s.H, Math.min(s.C, 0.2))(dark ? 26 : 76);
    const mono = palette(0, 0)(dark ? 8 : 98);
    if (style === 'mono')
        return mono;
    if (style !== 'tonal' && style !== 'vibrant')
        return content;
    const tonalPal = palette(s.H, clamp(s.C * 0.45, 0.02, 0.05));
    const tonal = firstSeparated((dark ? TONAL_TONES.dark : TONAL_TONES.light).map(tonalPal), [content, mono]);
    if (style === 'tonal')
        return tonal;
    const src = s.C < VIVID_CHROMA && accent ? hexToOklch(accent) : s;
    if (src.C < VIVID_CHROMA) {
        // 封面没有任何有彩色：纯黑 / 纯白，按明暗选；选中的那个和忠实撞在一起（白封面配纯白）时换成另一个
        return firstSeparated(dark ? ['#000000', '#FFFFFF'] : ['#FFFFFF', '#000000'], [content, tonal, mono]);
    }
    const pal = palette(src.H, 0.4);
    const start = vibrantStartTone(pal, dark);
    const away = start >= toneOf(content) ? 2 : -2; // 离忠实的色调越远越容易分开
    return firstSeparated(vibrantTones(start, away).map(pal), [content, tonal, mono]);
}
/**
 * @typedef {object} CardPalette 所有模板共用的一套卡片颜色
 * @property {string} bg        背景
 * @property {string} container 比背景略深（浅色）/ 略亮（深色）的容器色
 * @property {string} on        正文色，对 bg 对比度 ≥ 7；中间调背景黑白都够不到 7 时，取黑 / 白能达到的最大值
 * @property {string} onVar     次要文字色，对 bg 对比度 ≥ 4.5
 * @property {string} accent    强调色，对 bg 对比度 ≥ 4.5
 * @property {boolean} isDark   背景是否深色（按对比度判断，与 mode 无关）
 * @property {string} track     进度条轨道等：on 的 16% 透明度，'rgba(...)'
 * @property {string} shadow    阴影：深色 'rgba(0, 0, 0, 0.5)'，浅色 on 的 25% 透明度
 */
/**
 * 由种子色算出一张卡片的全部颜色。风格直接决定背景：
 * - content 忠实：封面自己的颜色（荧光色压到彩度 0.2）。mode 为 'auto' 时不改色调；
 *   固定浅色 / 深色时，种子色色调不合适（浅色 < 72、深色 > 32）就换成同色相的 76 / 26 色调。
 * - tonal 柔和：同色相、低彩度（0.02–0.05）、很浅（88）或很深（18）；若与忠实或单色的背景相距不足 ΔE 8，
 *   依次试 TONAL_TONES 里后面的色调。
 * - vibrant 鲜明：最鲜艳的色相满彩度；种子色是无彩色时用 accent 的色相，都没有则纯黑 / 纯白。
 *   与其它三种背景相距不足 ΔE 8 时，色调（26–76）朝远离忠实的方向挪。
 * - mono 单色：纯灰（98 / 8）；accent 仍是卡片上唯一的颜色。
 * 四种风格的背景（同一 seed / accent / mode / meanL）两两相距 ΔE ≥ 8，色域放不下时取最远的。
 * 文字色、容器色、强调色都由背景推出，并保证对比度。
 * @param {object} args
 * @param {string} args.seed '#RRGGBB'，当前选中的色块或自定义颜色
 * @param {string|null} [args.accent] 封面强调色
 * @param {'content'|'tonal'|'vibrant'|'mono'} [args.style] 未知值按 'content'
 * @param {'auto'|'light'|'dark'} [args.mode] 'auto' 用 meanL 决定明暗
 * @param {number} [args.meanL] 封面平均亮度，mode 为 'auto' 时用
 * @returns {CardPalette}
 */
function cardPalette({ seed, accent = null, style = 'content', mode = 'auto', meanL = 0.5 }) {
    const dark = resolveDark(mode, meanL);
    const bg = cardBackground({ seed, accent, style, dark, forced: mode === 'light' || mode === 'dark' });
    const b = hexToOklch(bg);
    const isDark = contrast(bg, '#FFFFFF') >= contrast(bg, '#000000'); // 用纯黑比：#111 会让 L* 50 附近的背景选白字，白字达不到 4.5
    const dir = isDark ? 1 : -1;
    const on = ensureContrast(palette(b.H, Math.min(b.C * 0.25, 0.025)), isDark ? 97 : 12, bg, 7, dir);
    const onVar = ensureContrast(palette(b.H, Math.min(Math.max(b.C * 0.5, 0.02), 0.08)), isDark ? 80 : 35, bg, 4.5, dir);
    const container = palette(b.H, b.C * 0.9)(clamp(toneOf(bg) + (isDark ? 8 : -6), 4, 98));
    // 强调色：用封面的 accent；它和背景色相太近（背景有彩色时）或没有 accent，就换成背景的补色方向
    let a = accent ? hexToOklch(accent) : null;
    if (!a || (b.C >= VIVID_CHROMA && hueDistance(a.H, b.H) < 40)) {
        a = { H: (b.H + 175) % 360, C: clamp(b.C * 0.6, 0.06, 0.12) };
    }
    const accentHex = ensureContrast(palette(a.H, Math.max(a.C, 0.06)), isDark ? 86 : 38, bg, 4.5, dir);
    return {
        bg, container, on, onVar, accent: accentHex, isDark,
        track: withAlpha(on, 0.16),
        shadow: isDark ? 'rgba(0, 0, 0, 0.5)' : withAlpha(on, 0.25),
    };
}

};
__mods["lyrics.js"] = function(require, module, exports){
"use strict";
// 歌词解析：去掉 LRC 时间轴/元数据，按三种模式把文本分成 [{ o, t }]（原文 / 译文）。
// 纯逻辑模块，无依赖。
Object.defineProperty(exports, "__esModule", { value: true });
exports.stripLrc = stripLrc;
exports.parseLyrics = parseLyrics;
// [mm:ss.xx] [mm:ss:xx] [mm:ss] [hh:mm:ss] 这类时间标签
const TIMESTAMP = /\[\s*\d{1,3}\s*:\s*\d{1,2}(?:\s*[.:]\s*\d{1,3})?\s*\]/g;
// 增强型 LRC 的逐字时间标签 <mm:ss.xx>
const WORD_TIMESTAMP = /<\s*\d{1,3}\s*:\s*\d{1,2}(?:\s*[.:]\s*\d{1,3})?\s*>/g;
// [ti:..] [ar:..] [al:..] [by:..] [offset:..] 等元数据标签：字母键名 + 冒号
const META_TAG = /\[\s*[A-Za-z]{1,12}\s*:[^\]]*\]/g;
/**
 * 去掉一行里所有 LRC 时间标签和元数据标签，并去掉首尾空白。
 * 不带冒号的方括号（如 `[Chorus]`）不是 LRC 标签，原样保留。
 */
function stripLrc(line) {
    return String(line)
        .replace(TIMESTAMP, '')
        .replace(WORD_TIMESTAMP, '')
        .replace(META_TAG, '')
        .trim();
}
/**
 * 清洗成一组行：每行去标签、连续空白折成一个半角空格；空行用 '' 保留（作为段落分隔），
 * 但原本有内容、去掉标签后什么都不剩的行（纯元数据/纯时间轴）直接丢弃，不当作分隔。
 */
function cleanLines(raw) {
    const lines = [];
    for (const src of String(raw ?? '').replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
        const stripped = stripLrc(src);
        if (!stripped && src.trim())
            continue;
        lines.push(stripped.replace(/\s+/g, ' '));
    }
    return lines;
}
/** 按空行把行分成若干段，忽略首尾和连续的空行。 */
function splitBlocks(lines) {
    const blocks = [];
    let current = [];
    for (const line of lines) {
        if (line) {
            current.push(line);
        }
        else if (current.length) {
            blocks.push(current);
            current = [];
        }
    }
    if (current.length)
        blocks.push(current);
    return blocks;
}
/** 一段里的行 → 一组：1 行只有原文；偶数行前一半原文后一半译文；奇数行第一行原文其余译文。 */
function blockToGroup(block) {
    const n = block.length;
    if (n === 1)
        return { o: block[0], t: '' };
    const split = n % 2 === 0 ? n / 2 : 1;
    return { o: block.slice(0, split).join('\n'), t: block.slice(split).join('\n') };
}
/**
 * 把歌词文本解析成 [{ o, t }]。
 * - 'bilingual'（默认）：去空行后两行一组，第二行是译文；最后落单的一行译文为空。
 * - 'blocks'：空行分段，见 blockToGroup。
 * - 'single'：每个非空行一组，译文为空。
 * 无法识别的 mode 按 'bilingual' 处理；输入为空返回 []。
 */
function parseLyrics(raw, mode = 'bilingual') {
    const lines = cleanLines(raw);
    if (mode === 'blocks')
        return splitBlocks(lines).map(blockToGroup);
    const filled = lines.filter(Boolean);
    if (mode === 'single')
        return filled.map(o => ({ o, t: '' }));
    const groups = [];
    for (let i = 0; i < filled.length; i += 2)
        groups.push({ o: filled[i], t: filled[i + 1] ?? '' });
    return groups;
}

};
__mods["ruby.js"] = function(require, module, exports){
"use strict";
// 振假名（ルビ）：把歌词里的注音标记解析成段落，供折行和绘制使用。纯逻辑模块，无依赖。
//
// 三种写法：
//   ｜東京《とうきょう》   竖线（全角 ｜ 或半角 |）标出注音范围，注音可以是任何文字
//   東京《とうきょう》     省略竖线：《》前面连续的汉字就是注音范围，注音只能是假名
//   {東京|とうきょう}      花括号写法，注音可以是任何文字
// ｜《 写出字面上的 《。
//
// 省略竖线的写法只认「汉字 + 《假名》」，所以中文歌词里的书名号（如「喜欢《晴天》」）不会被当成注音。
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseRuby = parseRuby;
exports.hasRuby = hasRuby;
exports.stripRuby = stripRuby;
exports.rubySegments = rubySegments;
const HAN_RUN = '[\\p{Script=Han}々〆ヵヶ]{1,20}';
const KANA_RUN = '[\\p{Script=Hiragana}\\p{Script=Katakana}ー]{1,30}';
const RUBY = new RegExp([
    '[｜|]《', // 1. 转义：字面上的 《
    '[｜|]([^｜|《》\\n]{1,20})《([^《》\\n]{1,30})》', // 2. 竖线写法
    '\\{([^{}|\\n]{1,20})\\|([^{}|\\n]{1,30})\\}', // 3. 花括号写法
    `(${HAN_RUN})《(${KANA_RUN})》`, // 4. 省略竖线
].join('|'), 'gu');
const nonEmpty = (s) => /\S/.test(s);
/**
 * 把一段文本拆成 [{ t }] 和 [{ b, r }]：t 是普通文本，b 是被注音的文字，r 是注音。
 * 相邻的普通文本会合并；没有注音标记时返回 [{ t: text }]（空文本返回 []）。
 * 注音或被注音的文字只有空白时，按普通文本处理。
 */
function parseRuby(text) {
    const src = String(text ?? '');
    const out = [];
    const pushText = (t) => {
        if (!t)
            return;
        const last = out[out.length - 1];
        if (last && last.t !== undefined)
            last.t += t;
        else
            out.push({ t });
    };
    let at = 0;
    for (const m of src.matchAll(RUBY)) {
        pushText(src.slice(at, m.index));
        at = m.index + m[0].length;
        if (m[1] === undefined && m[3] === undefined && m[5] === undefined) {
            pushText('《');
            continue;
        }
        const b = m[1] ?? m[3] ?? m[5];
        const r = (m[2] ?? m[4] ?? m[6]).trim();
        if (nonEmpty(b) && nonEmpty(r))
            out.push({ b, r });
        else
            pushText(b);
    }
    pushText(src.slice(at));
    return out;
}
/** 文本里有没有注音（转义的 ｜《 不算）。 */
function hasRuby(text) {
    return parseRuby(text).some((s) => s.r !== undefined);
}
/** 去掉注音，只留被注音的文字（用于重点句列表这类纯文本的地方）。 */
function stripRuby(text) {
    return parseRuby(text).map((s) => s.t ?? s.b).join('');
}
/** 按「是否显示注音」得到要排版的段落：不显示时注音段落并回普通文本。 */
function rubySegments(text, show = true) {
    const segs = parseRuby(text);
    if (show)
        return segs;
    const plain = segs.map((s) => s.t ?? s.b).join('');
    return plain ? [{ t: plain }] : [];
}

};
__mods["text.js"] = function(require, module, exports){
"use strict";
// 文字工具：文种检测和中日英混排的折行（禁则处理、按词组断行、防孤字）。
// 纯逻辑模块：折行所需的宽度由调用方通过 measure 回调提供（canvas measureText 或测试里的固定宽度）。
Object.defineProperty(exports, "__esModule", { value: true });
exports.NO_END = exports.NO_START = void 0;
exports.hasKana = hasKana;
exports.hasHan = hasHan;
exports.hasHangul = hasHangul;
exports.wrap = wrap;
exports.wrapRuby = wrapRuby;
/* ------------------------------------------------------------------ */
/* 文种检测                                                            */
/* ------------------------------------------------------------------ */
// 平假名、片假名（含长音符 ー、小写假名、片假名扩展、半角片假名），不含中点 ・
const KANA = /[ぁ-ゖゝ-ゟァ-ヺー-ヿㇰ-ㇿｦ-ﾟ]/;
function hasKana(s) { return KANA.test(s); }
function hasHan(s) { return /\p{Script=Han}/u.test(s); }
function hasHangul(s) { return /\p{Script=Hangul}/u.test(s); }
/* ------------------------------------------------------------------ */
/* 禁则字符                                                            */
/* ------------------------------------------------------------------ */
/** 不能出现在行首的字符：句读点、闭括号、长音符、省略号、小写假名等。 */
exports.NO_START = new Set(Array.from('、。，．,.!?！？：；:;・ー…‥」』）)】》〉”’]}〕］｝〗〙〛〜～' +
    'ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ'));
/** 不能出现在行尾的字符：开括号、开引号。 */
exports.NO_END = new Set(Array.from('「『（(【《〈“‘[{〔［｛〖〘〚'));
/* ------------------------------------------------------------------ */
/* 分词                                                                */
/* ------------------------------------------------------------------ */
const SPACE = /\s/;
// 拉丁字母（含带音标的）、数字、撇号、连字符：连续出现时算同一个词
const WORD = /[A-Za-z0-9À-ɏḀ-ỿ'’-]/;
// 组合符号、变体选择符、肤色修饰符、零宽连接符：必须和前一个字符粘在一起
const EXTEND = /[\p{M}‍︀-️\u{1F3FB}-\u{1F3FF}]/u;
const isSpace = tok => /^\s+$/.test(tok);
/** 连续的拉丁词是一个 token，空格各自一个 token，其余每个字符（按码点）一个 token。 */
function tokenize(text) {
    const tokens = [];
    let kind = ''; // 当前最后一个 token 的类型：'word' | 'space' | 'other'
    let joinNext = false; // 上一个字符是零宽连接符 ZWJ
    for (const ch of text) {
        if (tokens.length && kind !== 'space' && (joinNext || EXTEND.test(ch))) {
            tokens[tokens.length - 1] += ch;
        }
        else if (SPACE.test(ch)) {
            tokens.push(ch);
            kind = 'space';
        }
        else if (WORD.test(ch)) {
            if (kind === 'word')
                tokens[tokens.length - 1] += ch;
            else {
                tokens.push(ch);
                kind = 'word';
            }
        }
        else {
            tokens.push(ch);
            kind = 'other';
        }
        joinNext = ch === '‍';
    }
    return tokens;
}
/* ------------------------------------------------------------------ */
/* 折行                                                                */
/* ------------------------------------------------------------------ */
const EPS = 1e-9; // 浮点累加的容差，避免恰好排满的行被误判为放不下
const PHRASE_BREAK_MIN = 0.4; // 空格要在行宽的 40% 之后，才值得在那里断开
/**
 * 把一个段落的 token 排成若干行（不含防孤字）。
 * 状态是当前行 line（token 数组）和它拼出的字符串 str；token 放不下时调用 breakLine
 * 把行首部分输出、行尾部分留给下一行，再重试。
 */
function layout(measure, tokens, maxWidth) {
    const lines = [];
    let line = [];
    let str = '';
    const fits = s => measure(s) <= maxWidth + EPS;
    const setLine = toks => {
        let from = 0;
        while (from < toks.length && isSpace(toks[from]))
            from++; // 行首不留空格
        line = toks.slice(from);
        str = line.join('');
    };
    const emit = toks => {
        const s = toks.join('').trim();
        if (s)
            lines.push(s);
    };
    const push = tok => { line.push(tok); str += tok; };
    // 单个 token 比整行还宽（如超长英文单词）：按字符拆，最后一段留作当前行。
    const splitLong = tok => {
        for (const ch of tok) {
            if (line.length && !fits(str + ch)) {
                emit(line);
                setLine([]);
            }
            push(ch);
        }
    };
    // tok 放不下当前（非空）行：输出行首，保留行尾，调用方再重试 tok。每次至少让当前行变短一个 token。
    const breakLine = tok => {
        let trailingSpace = false;
        while (isSpace(line[line.length - 1])) {
            line.pop();
            trailingSpace = true;
        }
        str = line.join('');
        // 行尾本来就是空格：这就是自然的断点，空格丢掉
        if (trailingSpace) {
            emit(line);
            setLine([]);
            return;
        }
        // 1. 行里有空格且最后一个空格在行宽 40% 之后：按词组在那里断开，空格丢掉，其后的部分接到下一行
        let sp = line.length - 1;
        while (sp > 0 && !isSpace(line[sp]))
            sp--;
        if (sp > 0 && measure(line.slice(0, sp).join('')) > PHRASE_BREAK_MIN * measure(str)) {
            emit(line.slice(0, sp));
            setLine(line.slice(sp + 1));
            return;
        }
        // 2./3. 禁则：断点 i 把 line[0..i) 留在本行，line[i..] 连同 tok 去下一行。
        //   - 下一行的第一个 token 属于 NO_START：把本行最后一个 token 一起带下去（追い出し）
        //   - 本行最后一个 token 属于 NO_END：把它移到下一行
        //   本行至少保留一个 token；两条规则可能连锁（如「…。」），所以循环到稳定为止。
        //   整行只有一个长词时没有整词可带，退回到按字符带下去。
        if (line.length === 1)
            line = Array.from(line[0]);
        let i = line.length;
        for (let moved = true; moved;) {
            moved = false;
            const nextFirst = i < line.length ? line[i] : tok;
            if (i > 1 && exports.NO_START.has(nextFirst)) {
                i--;
                moved = true;
            }
            if (i > 1 && exports.NO_END.has(line[i - 1])) {
                i--;
                moved = true;
            }
        }
        emit(line.slice(0, i));
        setLine(line.slice(i));
    };
    const place = tok => {
        for (;;) {
            if (isSpace(tok)) {
                if (!line.length)
                    return; // 行首空格丢掉
                if (fits(str + tok))
                    push(tok);
                else {
                    emit(line);
                    setLine([]);
                } // 放不下的空格就是断点
                return;
            }
            if (fits(str + tok)) {
                push(tok);
                return;
            }
            if (!line.length) {
                splitLong(tok);
                return;
            }
            breakLine(tok);
        }
    };
    tokens.forEach(place);
    emit(line);
    return lines;
}
const charCount = s => Array.from(s).length;
/**
 * 折一个段落。结果 ≥ 2 行且最后一行 ≤ 2 个字符时（孤字），
 * 在 [maxWidth×0.5, maxWidth] 里二分出仍能保持同样行数的最小宽度，按它重排一次。
 */
function wrapParagraph(measure, text, maxWidth) {
    const tokens = tokenize(text);
    const lines = layout(measure, tokens, maxWidth);
    const count = lines.length;
    if (count < 2 || charCount(lines[count - 1]) > 2)
        return lines;
    let lo = maxWidth * 0.5, hi = maxWidth, best = lines;
    for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        const trial = layout(measure, tokens, mid);
        if (trial.length === count) {
            hi = mid;
            best = trial;
        }
        else
            lo = mid;
    }
    return best;
}
/**
 * 把 text 折成宽度不超过 maxWidth 的若干行。
 * measure(s) 返回字符串 s 的宽度。`\n` 是硬换行，每段单独折行；空段落不产生行；每行首尾空白已去掉。
 */
function wrap(measure, text, maxWidth) {
    return String(text ?? '')
        .split(/\r\n|\r|\n/)
        .flatMap(paragraph => wrapParagraph(measure, paragraph, maxWidth));
}
/* ------------------------------------------------------------------ */
/* 带注音的折行                                                        */
/* ------------------------------------------------------------------ */
// 每个注音段落在折行时换成一个私用区字符：它是一个 token，不会被拆开，禁则和防孤字照常生效。
const SLOT = 0xF0000; // 补充私用区 A
const SLOT_RE = /[\u{F0000}-\u{FFFFD}]/gu;
/**
 * 折带注音的文本。segs 来自 parseRuby：[{ t }] 是普通文本，[{ b, r }] 是注音段落。
 * measure(s) 量普通文本；rubyWidth(seg, before, after) 是一个注音段落在这一行里占的宽度，
 * before / after 是它左右相邻的那个字符（在行首/行尾时是 ''，相邻的是另一个注音段落时是 null），
 * 用来决定注音能不能探出到旁边的假名上方。
 * 返回若干行，每行是一个段落数组；没有注音段落时结果和 wrap() 完全一样（每行是 [{ t }]）。
 */
function wrapRuby(measure, segs, maxWidth, rubyWidth) {
    const groups = [];
    let text = '';
    for (const s of segs) {
        if (s.r === undefined) {
            text += String(s.t ?? '').replace(SLOT_RE, '');
            continue;
        }
        text += String.fromCodePoint(SLOT + groups.length);
        groups.push(s);
    }
    const groupAt = cp => (cp >= SLOT && cp < SLOT + groups.length ? groups[cp - SLOT] : null);
    // 相邻字符：行首行尾是 ''，相邻的是另一个注音段落时是 null
    const neighbor = ch => (ch === undefined ? '' : groupAt(ch.codePointAt(0)) ? null : ch);
    const measureMixed = s => {
        const chars = Array.from(s);
        let w = 0, run = '';
        chars.forEach((ch, i) => {
            const g = groupAt(ch.codePointAt(0));
            if (!g) {
                run += ch;
                return;
            }
            if (run) {
                w += measure(run);
                run = '';
            }
            w += rubyWidth(g, neighbor(chars[i - 1]), neighbor(chars[i + 1]));
        });
        return run ? w + measure(run) : w;
    };
    const toSegs = line => {
        const out = [];
        let run = '';
        for (const ch of line) {
            const g = groupAt(ch.codePointAt(0));
            if (!g) {
                run += ch;
                continue;
            }
            if (run) {
                out.push({ t: run });
                run = '';
            }
            out.push(g);
        }
        if (run)
            out.push({ t: run });
        return out;
    };
    return wrap(groups.length ? measureMixed : measure, text, maxWidth).map(toSegs);
}

};
__mods["render/blur.js"] = function(require, module, exports){
"use strict";
// Own Gaussian blur for the blurred-cover backgrounds (immersive, depth).
//
// Why not ctx.filter = 'blur()': Safari has no canvas filter, and the browsers that do have one
// blur in gamma-encoded sRGB, so two saturated colours average into a muddy grey. This module
// gives the same pixels on every browser and blurs in linear light instead.
//
// Algorithm: three successive box blurs per axis approximate a Gaussian (the "boxes for Gauss"
// construction). Each box pass is a sliding window, so the cost is O(pixels) whatever the radius.
// Colour is premultiplied by alpha while it is blurred, and the image is extended past its borders by
// repeating the edge pixels, so borders neither darken nor fade out.
//
// `sigma` is the standard deviation in pixels, the same quantity CSS `blur(<length>)` takes.
Object.defineProperty(exports, "__esModule", { value: true });
exports.blurRGBA = blurRGBA;
exports.blurImage = blurImage;
exports.createBlurCache = createBlurCache;
/** Below this standard deviation the image is returned unchanged. */
const MIN_SIGMA = 0.25;
/** blurImage keeps the working sigma at or above this many pixels; a smooth result survives being scaled up. */
const MIN_WORK_SIGMA = 6;
/** Largest downscale factor blurImage will use (a power of two). */
const MAX_REDUCTION = 8;
/** Resolution of the linear → sRGB table. */
const LUT_SIZE = 4096;
const LUT_MAX = LUT_SIZE - 1;
/** 8-bit sRGB value → linear light, 0..1. */
const SRGB_TO_LINEAR = new Float32Array(256);
/** Linear light quantised to LUT_SIZE steps → 8-bit sRGB (already rounded). */
const LINEAR_TO_SRGB = new Uint8Array(LUT_SIZE);
for (let i = 0; i < 256; i++) {
    const c = i / 255;
    SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
for (let i = 0; i < LUT_SIZE; i++) {
    const l = i / LUT_MAX;
    const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
    LINEAR_TO_SRGB[i] = Math.round(c * 255);
}
/**
 * Radii of three box blurs whose combined variance is closest to sigma² (sizes are odd, so radius = (size − 1) / 2).
 * Standard "boxes for Gauss" construction: n boxes, `m` of the smaller odd width and the rest of the next odd width.
 */
function boxRadii(sigma) {
    const n = 3;
    const ideal = Math.sqrt((12 * sigma * sigma) / n + 1);
    let low = Math.floor(ideal);
    if (low % 2 === 0)
        low--;
    const m = Math.round((12 * sigma * sigma - n * low * low - 4 * n * low - 3 * n) / (-4 * low - 4));
    const radii = [];
    for (let i = 0; i < n; i++)
        radii.push(((i < m ? low : low + 2) - 1) / 2);
    return radii;
}
/**
 * One horizontal box pass over interleaved 4-channel float rows; a window that runs past either end repeats the end
 * pixel (blurCore pads the image so that never reaches the visible part). The window sum is carried along the row in
 * double precision, so the float32 buffers do not accumulate drift.
 */
function boxHorizontal(src, dst, w, h, r) {
    const inv = 1 / (2 * r + 1);
    const last = w - 1;
    // Window for x = 0 covers −r..r: r + 1 copies of pixel 0 plus pixels 1..r (those past the end repeat the last pixel).
    const reach = Math.min(r, last);
    const pastEnd = r - reach;
    for (let y = 0; y < h; y++) {
        const row = y * w * 4;
        let s0 = src[row] * (r + 1);
        let s1 = src[row + 1] * (r + 1);
        let s2 = src[row + 2] * (r + 1);
        let s3 = src[row + 3] * (r + 1);
        for (let k = 1; k <= reach; k++) {
            const p = row + k * 4;
            s0 += src[p];
            s1 += src[p + 1];
            s2 += src[p + 2];
            s3 += src[p + 3];
        }
        if (pastEnd > 0) {
            const p = row + last * 4;
            s0 += src[p] * pastEnd;
            s1 += src[p + 1] * pastEnd;
            s2 += src[p + 2] * pastEnd;
            s3 += src[p + 3] * pastEnd;
        }
        for (let x = 0; x < w; x++) {
            const o = row + x * 4;
            dst[o] = s0 * inv;
            dst[o + 1] = s1 * inv;
            dst[o + 2] = s2 * inv;
            dst[o + 3] = s3 * inv;
            const add = row + (x + r + 1 < w ? x + r + 1 : last) * 4;
            const sub = row + (x - r > 0 ? x - r : 0) * 4;
            s0 += src[add] - src[sub];
            s1 += src[add + 1] - src[sub + 1];
            s2 += src[add + 2] - src[sub + 2];
            s3 += src[add + 3] - src[sub + 3];
        }
    }
}
/**
 * One vertical box pass. Works on whole rows (one running sum per column) so memory is read sequentially.
 */
function boxVertical(src, dst, w, h, r) {
    const stride = w * 4;
    const inv = 1 / (2 * r + 1);
    const last = h - 1;
    const acc = new Float64Array(stride);
    const reach = Math.min(r, last);
    const pastEnd = r - reach;
    for (let i = 0; i < stride; i++)
        acc[i] = src[i] * (r + 1);
    for (let k = 1; k <= reach; k++) {
        const p = k * stride;
        for (let i = 0; i < stride; i++)
            acc[i] += src[p + i];
    }
    if (pastEnd > 0) {
        const p = last * stride;
        for (let i = 0; i < stride; i++)
            acc[i] += src[p + i] * pastEnd;
    }
    for (let y = 0; y < h; y++) {
        const o = y * stride;
        const add = (y + r + 1 < h ? y + r + 1 : last) * stride;
        const sub = (y - r > 0 ? y - r : 0) * stride;
        for (let i = 0; i < stride; i++) {
            dst[o + i] = acc[i] * inv;
            acc[i] += src[add + i] - src[sub + i];
        }
    }
}
/**
 * Linear-light float image for the box passes: premultiplied, padded by `pad` pixels on every side with the border pixels
 * repeated. The source is (width·k) × (height·k) sRGB bytes; each k × k block is averaged (in linear light) into one pixel,
 * so k > 1 is a gamma-correct downscale.
 */
function loadLinear(data, width, height, k, pad) {
    const stride = (width + 2 * pad) * 4;
    const buf = new Float32Array(stride * (height + 2 * pad));
    const srcStride = width * k * 4;
    const norm = 1 / (k * k);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            let r = 0;
            let g = 0;
            let b = 0;
            let a = 0;
            for (let dy = 0; dy < k; dy++) {
                let i = (y * k + dy) * srcStride + x * k * 4;
                for (let dx = 0; dx < k; dx++, i += 4) {
                    const alpha = data[i + 3];
                    if (alpha === 255) { // opaque, the usual case: no premultiplying needed
                        r += SRGB_TO_LINEAR[data[i]];
                        g += SRGB_TO_LINEAR[data[i + 1]];
                        b += SRGB_TO_LINEAR[data[i + 2]];
                        a += 1;
                    }
                    else if (alpha > 0) { // alpha 0 contributes nothing
                        const weight = alpha / 255;
                        r += SRGB_TO_LINEAR[data[i]] * weight;
                        g += SRGB_TO_LINEAR[data[i + 1]] * weight;
                        b += SRGB_TO_LINEAR[data[i + 2]] * weight;
                        a += weight;
                    }
                }
            }
            const o = (y + pad) * stride + (x + pad) * 4;
            buf[o] = r * norm;
            buf[o + 1] = g * norm;
            buf[o + 2] = b * norm;
            buf[o + 3] = a * norm;
        }
    }
    // Repeat the border pixels: left and right of every row first, then the rows above and below.
    for (let y = pad; y < pad + height; y++) {
        const row = y * stride;
        for (let x = 0; x < pad; x++) {
            for (let c = 0; c < 4; c++) {
                buf[row + x * 4 + c] = buf[row + pad * 4 + c];
                buf[row + (pad + width + x) * 4 + c] = buf[row + (pad + width - 1) * 4 + c];
            }
        }
    }
    for (let y = 0; y < pad; y++) {
        buf.copyWithin(y * stride, pad * stride, (pad + 1) * stride);
        buf.copyWithin((pad + height + y) * stride, (pad + height - 1) * stride, (pad + height) * stride);
    }
    return buf;
}
/**
 * The shared pipeline: sRGB bytes → linear light (optionally downscaled k×) → three box passes per axis → sRGB bytes.
 * @param data  (width·k) × (height·k) RGBA bytes
 * @returns width × height RGBA bytes
 */
function blurCore(data, width, height, sigma, k) {
    // Padding of the three radii lets every output pixel see the exact edge-repeated extension of the image: clamping
    // again inside each pass would pull the border colour toward the interior. It is capped at the larger image side so an
    // enormous sigma cannot allocate an enormous buffer; the cap only matters for a sigma far larger than the image.
    const radii = boxRadii(sigma);
    const pad = Math.min(radii[0] + radii[1] + radii[2], Math.max(width, height));
    const pw = width + 2 * pad;
    const ph = height + 2 * pad;
    let cur = loadLinear(data, width, height, k, pad);
    let tmp = new Float32Array(cur.length);
    // Three box passes per axis; a radius of 0 is the identity, so it is skipped.
    for (const r of radii) {
        if (r > 0) {
            boxHorizontal(cur, tmp, pw, ph, r);
            [cur, tmp] = [tmp, cur];
        }
    }
    for (const r of radii) {
        if (r > 0) {
            boxVertical(cur, tmp, pw, ph, r);
            [cur, tmp] = [tmp, cur];
        }
    }
    // Crop the padding off, un-premultiply, linear → sRGB through the table, round to bytes.
    const out = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = ((y + pad) * pw + x + pad) * 4;
            const alpha = cur[i + 3];
            const a8 = alpha * 255;
            if (a8 < 0.5)
                continue; // rounds to fully transparent; the buffer is already zeroed
            const scale = LUT_MAX / alpha; // un-premultiply and map 0..1 onto the table in one multiply
            const r = (cur[i] * scale + 0.5) | 0;
            const g = (cur[i + 1] * scale + 0.5) | 0;
            const b = (cur[i + 2] * scale + 0.5) | 0;
            const o = (y * width + x) * 4;
            out[o] = LINEAR_TO_SRGB[r < LUT_MAX ? r : LUT_MAX];
            out[o + 1] = LINEAR_TO_SRGB[g < LUT_MAX ? g : LUT_MAX];
            out[o + 2] = LINEAR_TO_SRGB[b < LUT_MAX ? b : LUT_MAX];
            out[o + 3] = a8; // Uint8ClampedArray rounds and clamps
        }
    }
    return out;
}
/**
 * Gaussian blur of an RGBA pixel buffer, computed in linear light, with the image extended past its borders by
 * repeating the edge pixels. Because box widths are whole odd numbers, sigma is honoured to about 6 % from sigma 3 up,
 * roughly to 20 % around sigma 1, and sigmas below about 0.7 leave the pixels unchanged.
 * @param {Uint8ClampedArray} data  width × height × 4 sRGB bytes, straight (non-premultiplied) alpha, as from getImageData
 * @param {number} sigma  standard deviation in pixels; 0.25 or less returns an unchanged copy
 * @returns {Uint8ClampedArray} a new buffer of the same size
 */
function blurRGBA(data, width, height, sigma) {
    const len = width * height * 4;
    if (data.length !== len)
        throw new RangeError(`blurRGBA: expected ${len} bytes for ${width}x${height}, got ${data.length}`);
    if (!(sigma > MIN_SIGMA))
        return new Uint8ClampedArray(data);
    return blurCore(data, width, height, sigma, 1);
}
/** A canvas through the DOM when there is one, an OffscreenCanvas otherwise (workers). */
function makeCanvas(w, h) {
    if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        return canvas;
    }
    return new OffscreenCanvas(w, h);
}
/** Pixel size of a canvas image source (images report their intrinsic size, not the layout size). */
function sourceSize(source) {
    return [source.naturalWidth || source.width || 0, source.naturalHeight || source.height || 0];
}
/** object-fit: cover into a w × h context; fy 0 keeps the top, 0.5 the middle, 1 the bottom when the crop is vertical. */
function drawCover(ctx, source, w, h, fy) {
    const [sw, sh] = sourceSize(source);
    if (!sw || !sh)
        return;
    const s = Math.max(w / sw, h / sh);
    const cw = w / s;
    const ch = h / s;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, (sw - cw) / 2, (sh - ch) * fy, cw, ch, 0, 0, w, h);
}
/**
 * How far to shrink before blurring: a power of two that leaves the working sigma at MIN_WORK_SIGMA or more.
 * Blurring a ¼-size copy with sigma/4 and scaling it back up looks the same as blurring at full size, at 1/16 of the work.
 */
function reductionFor(sigma) {
    let f = 1;
    while (f < MAX_REDUCTION && sigma / (f * 2) >= MIN_WORK_SIGMA)
        f *= 2;
    return f;
}
/**
 * Draws `source` object-fit: cover into an outW × outH canvas and blurs it.
 * @param {CanvasImageSource} source
 * @param {number} outW  output width in device pixels
 * @param {number} outH  output height in device pixels
 * @param {number} sigma  standard deviation in device pixels; 0.25 or less is a plain draw
 * @param {{ fy?: number }} [opts]  fy: vertical focus 0..1 for the cover crop (0 top, 0.5 centre, 1 bottom), default 0.5
 * @returns {HTMLCanvasElement} an OffscreenCanvas where there is no document
 */
function blurImage(source, outW, outH, sigma, opts = {}) {
    const width = Math.max(1, Math.round(outW));
    const height = Math.max(1, Math.round(outH));
    const fy = Number.isFinite(opts.fy) ? Math.min(1, Math.max(0, opts.fy)) : 0.5;
    const out = makeCanvas(width, height);
    const outCtx = out.getContext('2d');
    if (!(sigma > MIN_SIGMA)) {
        drawCover(outCtx, source, width, height, fy);
        return out;
    }
    // Blur at reduced size, then scale back up with smooth interpolation. The browser draws the cover once at output
    // size (f × f pixels per working pixel); blurCore averages those blocks in linear light, because the browser's own
    // downscale averages gamma-encoded values and would turn fine detail (text, halftone, noise) too dark and muddy.
    const f = reductionFor(sigma);
    const ww = Math.max(1, Math.round(width / f));
    const wh = Math.max(1, Math.round(height / f));
    const grab = makeCanvas(ww * f, wh * f);
    const grabCtx = grab.getContext('2d', { willReadFrequently: true });
    drawCover(grabCtx, source, ww * f, wh * f, fy);
    const pixels = grabCtx.getImageData(0, 0, ww * f, wh * f);
    const small = makeCanvas(ww, wh);
    const blurred = blurCore(pixels.data, ww, wh, (sigma * ww) / width, f);
    small.getContext('2d').putImageData(new ImageData(blurred, ww, wh), 0, 0);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(small, 0, 0, ww, wh, 0, 0, width, height);
    return out;
}
/**
 * Memoises blurImage by source object identity and arguments, least recently used first out.
 * Returned canvases are shared between callers: draw from them, never draw onto them.
 * A source that is a canvas must not be redrawn after it has been blurred, or the cache serves the old blur.
 * @param {number} [limit=12]  most results kept
 * @returns {{ get(source: CanvasImageSource, outW: number, outH: number, sigma: number, opts?: { fy?: number }): HTMLCanvasElement }}
 */
function createBlurCache(limit = 12) {
    const bySource = new WeakMap(); // source → Map(key → entry)
    const recent = new Set(); // entries, oldest first
    return {
        get(source, outW, outH, sigma, opts = {}) {
            const key = `${outW}x${outH}|${sigma}|${opts.fy ?? 0.5}`;
            let entries = bySource.get(source);
            if (!entries)
                bySource.set(source, (entries = new Map()));
            let entry = entries.get(key);
            if (entry) {
                recent.delete(entry);
            }
            else {
                entry = { source, key, canvas: blurImage(source, outW, outH, sigma, opts) };
                entries.set(key, entry);
            }
            recent.add(entry);
            if (recent.size > limit) {
                const oldest = recent.values().next().value;
                recent.delete(oldest);
                bySource.get(oldest.source).delete(oldest.key);
            }
            return entry.canvas;
        },
    };
}

};
__mods["render/common.js"] = function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FONTS = exports.MONO = exports.W = void 0;
exports.preset = preset;
exports.familyFor = familyFor;
exports.setFont = setFont;
exports.wrapIn = wrapIn;
exports.rubyMetrics = rubyMetrics;
exports.rubyFit = rubyFit;
exports.wrapRubyIn = wrapRubyIn;
exports.drawRubyLines = drawRubyLines;
exports.drawLines = drawLines;
exports.drawSpaced = drawSpaced;
exports.rr = rr;
exports.drawCoverFit = drawCoverFit;
exports.drawCoverCard = drawCoverCard;
exports.parseTime = parseTime;
exports.progressFraction = progressFraction;
exports.drawWave = drawWave;
exports.drawQR = drawQR;
exports.verticalHeight = verticalHeight;
exports.drawVertical = drawVertical;
exports.makeDefaultCover = makeDefaultCover;
// Drawing helpers shared by every template. All coordinates are design pixels on a
// 540-wide card; the caller has already applied the device scale with setTransform.
const text_js_1 = require("../text.js");
require("../vendor/qrcode.js");
exports.W = 540;
const KR = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR"';
// 优先绑定播放器本机内置字体（Source / Mincho / GenRyu / Pearl / GenWan / Zhuque），零外部字体网络请求，离线与严格 CSP 下立即可用
const SANS_JP = `SourceJP, Source, "Noto Sans JP", "Yu Gothic UI", "Yu Gothic", YuGothic, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", Meiryo, ${KR}, sans-serif`;
const SANS_ZH = `Source, "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", ${KR}, sans-serif`;
const SERIF_JP = `Mincho, GenRyu, "Noto Serif JP", "Yu Mincho", YuMincho, "Hiragino Mincho ProN", "Noto Serif CJK JP", ${KR}, serif`;
const SERIF_ZH = `GenRyu, Mincho, "Noto Serif SC", "Songti SC", SimSun, "Noto Serif CJK SC", ${KR}, serif`;
exports.MONO = '"Roboto Mono", Consolas, "SF Mono", Menlo, monospace';
// web 置空以避免发起任何外链 WebFont 请求
exports.FONTS = {
    sans: { jp: SANS_JP, zh: SANS_ZH, w: { regular: 400, medium: 500, bold: 700 }, web: [] },
    serif: { jp: SERIF_JP, zh: SERIF_ZH, w: { regular: 400, medium: 600, bold: 600 }, web: [] },
    round: { jp: `Pearl, "Zen Maru Gothic", "Hiragino Maru Gothic ProN", ${SANS_JP}`, zh: `Pearl, ${SANS_ZH}`, w: { regular: 400, medium: 500, bold: 700 }, web: [] },
    hand: { jp: `"Klee One", "UD Digi Kyokasho NK-R", ${SERIF_JP}`,
        zh: `"LXGW WenKai", KaiTi, STKaiti, "Kaiti SC", ${SERIF_ZH}`, w: { regular: 400, medium: 600, bold: 600 }, web: [] },
    genryu: { jp: `GenRyu, ${SERIF_JP}`, zh: `GenRyu, ${SERIF_ZH}`, w: { regular: 400, medium: 600, bold: 700 }, web: [] },
    genwan: { jp: `GenWan, ${SERIF_JP}`, zh: `GenWan, ${SERIF_ZH}`, w: { regular: 400, medium: 600, bold: 700 }, web: [] },
    zhuque: { jp: `Zhuque, ${SERIF_JP}`, zh: `Zhuque, ${SERIF_ZH}`, w: { regular: 400, medium: 500, bold: 600 }, web: [] },
    custom: { jp: `"LCUserFont", ${SANS_JP}`, zh: `"LCUserFont", ${SANS_ZH}`, w: { regular: 400, medium: 500, bold: 700 }, web: [] },
};
function preset(state) {
    return exports.FONTS[state.font] || exports.FONTS.sans;
}
/** Japanese stack for text with kana or plain Latin, Chinese stack for Han/Hangul-only text. */
function familyFor(fp, text) {
    if ((0, text_js_1.hasKana)(text))
        return fp.jp;
    if ((0, text_js_1.hasHan)(text) || (0, text_js_1.hasHangul)(text))
        return fp.zh;
    return fp.jp;
}
function setFont(ctx, weight, size, family) {
    ctx.font = `${weight} ${size}px ${family}`;
}
function wrapIn(ctx, text, maxW) {
    return (0, text_js_1.wrap)((s) => ctx.measureText(s).width, text, maxW);
}
// ---------- furigana (ruby) ----------
const RUBY_SCALE = 0.5; // ruby is half the size of the text it annotates
/**
 * Ruby metrics for one line style. Each line that may carry ruby gets `band` extra px above it,
 * so the ruby clears the line before by about a quarter em. The whole card uses the same band
 * for every line of that kind, which keeps the line pitch even.
 */
function rubyMetrics(size, lh) {
    const rSize = size * RUBY_SCALE;
    const gap = size * 0.06;
    const band = Math.max(0, Math.ceil(size * 0.25 + gap + rSize - (lh - size)));
    return { size, rSize, gap, band };
}
// Ruby wider than its base may reach over a neighbouring kana, punctuation mark or space
// (never over kanji, Latin, another ruby group or past the line edge), by up to one ruby character.
const OVERHANG_ONTO = /^[\p{Script=Hiragana}\p{Script=Katakana}ー、。，．・：；！？「」『』（）〈〉【】…‥〜\s]$/u;
const canOverhang = (ch) => !!ch && OVERHANG_ONTO.test(Array.from(ch).pop());
/**
 * How a ruby group sits in its line: w = width it takes in the line, oL = how far the ruby
 * starts left of that box. before / after are the neighbouring characters ('' at a line edge,
 * null next to another ruby group).
 */
function rubyFit(s, before, after) {
    const excess = s.rw - s.bw;
    if (excess <= 0)
        return { w: s.bw, oL: 0 };
    const half = Math.min(excess / 2, s.cap);
    const oL = canOverhang(before) ? half : 0;
    const oR = canOverhang(after) ? half : 0;
    return { w: s.rw - oL - oR, oL };
}
/** Wrap parseRuby segments. r = rubyMetrics(...) plus baseFont and rubyFont. Ruby groups never break. */
function wrapRubyIn(ctx, segs, maxW, r) {
    ctx.font = r.rubyFont;
    const rw = segs.map((s) => (s.r === undefined ? 0 : ctx.measureText(s.r).width));
    ctx.font = r.baseFont;
    const sized = segs.map((s, i) => (s.r === undefined ? s : { ...s, bw: ctx.measureText(s.b).width, rw: rw[i], cap: r.rSize }));
    return (0, text_js_1.wrapRuby)((x) => ctx.measureText(x).width, sized, maxW, (s, before, after) => rubyFit(s, before, after).w);
}
// Neighbouring character of segment j in a line, in the same form wrapRuby passes it.
function edgeChar(segs, j, side) {
    const s = segs[j];
    if (!s)
        return '';
    if (s.r !== undefined)
        return null;
    const chars = Array.from(s.t);
    return (side < 0 ? chars[chars.length - 1] : chars[0]) ?? '';
}
const SEGMENTER = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'grapheme' }) : null;
const graphemes = (s) => (SEGMENTER ? Array.from(SEGMENTER.segment(s), (g) => g.segment) : Array.from(s));
/**
 * Draw text in a box wider than itself. CJK text is spread evenly with half a gap at each end
 * (the JIS 1:2:1 rule); Latin text and spaces stay together and are centred instead.
 */
function spread(ctx, text, x, box, y) {
    const chars = graphemes(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const slack = box - widths.reduce((a, b) => a + b, 0);
    if (slack < 0.5 || chars.length < 2 || /[\sA-Za-z0-9]/.test(text)) {
        ctx.fillText(text, x + Math.max(0, box - ctx.measureText(text).width) / 2, y);
        return;
    }
    const d = slack / chars.length;
    let cx = x + d / 2;
    chars.forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += widths[i] + d; });
}
/**
 * Lines from wrapRubyIn, each with `r.band` px of ruby space above its line box.
 * r = rubyMetrics(...) plus baseFont and rubyFont. Returns the block height.
 */
function drawRubyLines(ctx, lines, x, y, lh, align, r) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    lines.forEach((segs, i) => {
        const cy = y + i * (lh + r.band) + r.band + lh / 2;
        ctx.font = r.baseFont;
        const fits = segs.map((s, j) => (s.r === undefined
            ? { w: ctx.measureText(s.t).width, oL: 0 }
            : rubyFit(s, edgeChar(segs, j - 1, -1), edgeChar(segs, j + 1, 1))));
        const total = fits.reduce((a, f) => a + f.w, 0);
        let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
        segs.forEach((s, j) => {
            const f = fits[j];
            if (s.r === undefined) {
                ctx.fillText(s.t, cx, cy);
            }
            else {
                spread(ctx, s.b, cx, f.w, cy);
                ctx.font = r.rubyFont;
                spread(ctx, s.r, cx - f.oL, Math.max(f.w, s.rw), cy - r.size / 2 - r.gap - r.rSize / 2);
                ctx.font = r.baseFont;
            }
            cx += f.w;
        });
    });
    return lines.length * (lh + r.band);
}
/** Lines are drawn centred in their line box; returns the block height. */
function drawLines(ctx, lines, x, y, lh, align, draw) {
    if (draw) {
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh + lh / 2));
    }
    return lines.length * lh;
}
const HAS_LETTER_SPACING = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
/** Text with tracking (used for the small mono stamps). align: left | right. */
function drawSpaced(ctx, text, x, y, spacing, align) {
    ctx.textBaseline = 'middle';
    if (HAS_LETTER_SPACING) {
        ctx.letterSpacing = `${spacing}px`;
        ctx.textAlign = align;
        // letterSpacing adds trailing space after the last glyph; shift right-aligned text back.
        ctx.fillText(text, align === 'right' ? x + spacing : x, y);
        ctx.letterSpacing = '0px';
        return;
    }
    ctx.textAlign = 'left';
    const chars = Array.from(text);
    const width = chars.reduce((s, c) => s + ctx.measureText(c).width, 0) + spacing * (chars.length - 1);
    let cx = align === 'right' ? x - width : x;
    for (const c of chars) {
        ctx.fillText(c, cx, y);
        cx += ctx.measureText(c).width + spacing;
    }
}
function rr(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}
/** object-fit: cover. fy picks which part survives a vertical crop (0 = top, 0.5 = centre). */
function drawCoverFit(ctx, src, dx, dy, dw, dh, fy = 0.5) {
    const sw = src.width, sh = src.height;
    if (!sw || !sh)
        return;
    const s = Math.max(dw / sw, dh / sh);
    const cw = dw / s, ch = dh / s;
    ctx.drawImage(src, (sw - cw) / 2, (sh - ch) * fy, cw, ch, dx, dy, dw, dh);
}
/** Rounded cover with a soft shadow. k = device scale, because canvas shadows ignore the transform. */
function drawCoverCard(ctx, src, x, y, size, radius, shadow, k, h = size) {
    if (shadow) {
        ctx.save();
        ctx.shadowColor = shadow.color;
        ctx.shadowBlur = shadow.blur * k;
        ctx.shadowOffsetY = shadow.y * k;
        rr(ctx, x, y, size, h, radius);
        ctx.fillStyle = shadow.fill || '#000';
        ctx.fill();
        ctx.restore();
    }
    ctx.save();
    rr(ctx, x, y, size, h, radius);
    ctx.clip();
    drawCoverFit(ctx, src, x, y, size, h);
    ctx.restore();
}
function parseTime(s) {
    const m = String(s || '').trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);
    if (!m)
        return NaN;
    return m[2] === undefined ? Number(m[1]) : Number(m[1]) * 60 + Number(m[2]);
}
function progressFraction(extras) {
    const cur = parseTime(extras.cur), dur = parseTime(extras.dur);
    if (!(dur > 0) || !(cur >= 0))
        return 0.45;
    return Math.max(0, Math.min(1, cur / dur));
}
/** MD3 Expressive wavy progress: wave up to the playhead, flat track after it, stop dot at the end. */
function drawWave(ctx, x, y, w, frac, colors, stroke = 5, amp = 3.5, wl = 30) {
    const end = x + w * frac;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke;
    const x0 = x + stroke / 2;
    const waveEnd = Math.max(x0, end - stroke);
    if (waveEnd > x0) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        for (let px = x0; px <= waveEnd; px += 0.75)
            ctx.lineTo(px, y - Math.sin(((px - x) / wl) * Math.PI * 2) * amp);
        ctx.strokeStyle = colors.active;
        ctx.stroke();
    }
    const ts = Math.max(x0, end + stroke * 1.6), te = x + w - stroke * 2.4;
    if (te > ts) {
        ctx.beginPath();
        ctx.moveTo(ts, y);
        ctx.lineTo(te, y);
        ctx.strokeStyle = colors.track;
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x + w - stroke / 2, y, stroke / 2, 0, Math.PI * 2);
    ctx.fillStyle = colors.active;
    ctx.fill();
}
/** QR code on a light rounded tile with a two-module quiet zone. Returns false if the text can't be encoded. */
function drawQR(ctx, text, x, y, size, fg, bg) {
    const lib = globalThis.qrcode;
    if (!lib || !text)
        return false;
    let q;
    try {
        if (lib.stringToBytesFuncs && lib.stringToBytesFuncs['UTF-8'])
            lib.stringToBytes = lib.stringToBytesFuncs['UTF-8'];
        q = lib(0, 'M');
        q.addData(text, 'Byte');
        q.make();
    }
    catch {
        return false;
    }
    const n = q.getModuleCount();
    const m = size / (n + 4);
    ctx.fillStyle = bg;
    rr(ctx, x, y, size, size, size * 0.14);
    ctx.fill();
    ctx.fillStyle = fg;
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (q.isDark(r, c))
                ctx.fillRect(x + (c + 2) * m, y + (r + 2) * m, m + 0.05, m + 0.05);
        }
    }
    return true;
}
// Vertical Japanese text (留白 template). Brackets, long-vowel marks and Latin rotate 90°;
// 、。 move to the upper right of their cell.
const ROTATE = /[ー〜～…‥—―\-－–()（）「」『』【】〈〉《》\[\]［］{}｛｝<>＜＞=＝~]/;
const CORNER = /[、。，．,.]/;
function verticalHeight(ctx, text, size, spacingEm) {
    let h = 0;
    for (const ch of text) {
        if (ch === ' ' || ch === '　') {
            h += size * 0.5;
            continue;
        }
        const latin = /[A-Za-z0-9]/.test(ch);
        h += (latin ? ctx.measureText(ch).width : size) + size * spacingEm;
    }
    return Math.max(0, h - size * spacingEm);
}
function drawVertical(ctx, text, cx, y, size, spacingEm) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let yy = y;
    for (const ch of text) {
        if (ch === ' ' || ch === '　') {
            yy += size * 0.5;
            continue;
        }
        const latin = /[A-Za-z0-9]/.test(ch);
        const adv = latin ? ctx.measureText(ch).width : size;
        ctx.save();
        ctx.translate(cx, yy + adv / 2);
        if (latin || ROTATE.test(ch))
            ctx.rotate(Math.PI / 2);
        if (CORNER.test(ch))
            ctx.translate(size * 0.55, -size * 0.55);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
        yy += adv + size * spacingEm;
    }
}
function canvasOf(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
}
/** 1080×1080 sample cover: night-blue sky, a moon, a lone pole and wires. */
function makeDefaultCover() {
    const c = canvasOf(1080);
    const g = c.getContext('2d');
    g.scale(10.8, 10.8);
    g.fillStyle = '#23389C';
    g.fillRect(0, 0, 100, 100);
    g.fillStyle = '#EEF1FA';
    g.beginPath();
    g.arc(70, 28, 8.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#0F1F6B';
    g.lineWidth = 0.35;
    g.beginPath();
    g.moveTo(0, 56);
    g.quadraticCurveTo(44, 63, 100, 52);
    g.stroke();
    g.lineWidth = 0.3;
    g.beginPath();
    g.moveTo(0, 59);
    g.quadraticCurveTo(44, 66, 100, 55);
    g.stroke();
    g.fillStyle = '#0F1F6B';
    g.fillRect(23.2, 44, 1.6, 38);
    g.fillRect(19.5, 48, 9, 1);
    g.fillStyle = '#1B2E86';
    g.fillRect(0, 82, 100, 18);
    g.globalAlpha = 0.75;
    g.fillStyle = '#5DAEE6';
    g.fillRect(0, 81.6, 100, 0.5);
    g.globalAlpha = 1;
    g.fillStyle = '#E9BE6A';
    g.fillRect(62, 77, 1.6, 2.2);
    return c;
}

};
__mods["render/templates.js"] = function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEMPLATES = exports.BLUR_SIGMA = void 0;
exports.depthCrop = depthCrop;
// The five card templates. Each layout(ctx, env, p, draw) returns the card's content height
// in design pixels; with draw = false it only measures. Numbers follow the design boards
// (half of the 1080 export size). Colours come from env.pal (cardPalette in color.js), so
// every style and light/dark setting changes the card the same way in every template.
const color_js_1 = require("../color.js");
const text_js_1 = require("../text.js");
const common_js_1 = require("./common.js");
const blur_js_1 = require("./blur.js");
const PLACEHOLDER = '歌词会出现在这里';
const QR_LABEL = '长按识别二维码收听';
const SIGNATURE_TEXT = 'by sw0721.me';
const SIG_FONT = 'italic 500 11.5px Georgia, "Noto Serif JP", "Noto Serif SC", "Times New Roman", serif';
function drawSignature(ctx, env, color, rightX, y) {
    if (!env.st.watermark)
        return;
    ctx.save();
    ctx.font = SIG_FONT;
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(SIGNATURE_TEXT, rightX, y);
    ctx.restore();
}
// Gaussian sigma in design px for the photo templates' blur levels.
exports.BLUR_SIGMA = { light: 6, mid: 14, heavy: 24 };
// Preview and thumbnail layers are cached (dragging the 景深 crop or editing text never re-blurs);
// export-sized layers are large (a 2160-wide square is ~19 MB), so exports blur once and drop them.
const blurCache = (0, blur_js_1.createBlurCache)(6);
function blurred(env, src, w, h, sigma) {
    return env.purpose === 'export' ? (0, blur_js_1.blurImage)(src, w, h, sigma) : blurCache.get(src, w, h, sigma);
}
// ---------- shared pieces ----------
const plainOf = (segs) => segs.map((s) => s.t ?? s.b).join('');
/**
 * Wrap one kind of text (original or translation). When the card has ruby for that kind
 * (env.ruby.o / env.ruby.t), lines are segment arrays and every line gets the ruby band;
 * otherwise they are plain strings, exactly as before furigana existed.
 */
function wrapKind(ctx, env, segs, withRuby, weight, size, lh, family, maxW) {
    (0, common_js_1.setFont)(ctx, weight, size, family);
    if (!withRuby)
        return { lines: (0, common_js_1.wrapIn)(ctx, plainOf(segs), maxW), ruby: null };
    const r = (0, common_js_1.rubyMetrics)(size, lh);
    const rubyWeight = weight >= 600 ? env.fp.w.medium : env.fp.w.regular;
    r.baseFont = ctx.font;
    r.rubyFont = `${rubyWeight} ${r.rSize}px ${env.fp.jp}`;
    return { lines: (0, common_js_1.wrapRubyIn)(ctx, segs, maxW, r), ruby: r };
}
function measureGroup(ctx, env, g, maxW, spec) {
    const famO = (0, common_js_1.familyFor)(env.fp, g.o);
    const o = wrapKind(ctx, env, g.os, env.ruby.o, spec.oW, spec.oSize, spec.oLh, famO, maxW);
    let t = { lines: [], ruby: null }, famT = '';
    if (env.st.showTrans && g.ts.length) {
        famT = (0, text_js_1.hasKana)(g.t) ? env.fp.jp : env.fp.zh;
        t = wrapKind(ctx, env, g.ts, env.ruby.t, spec.tW, spec.tSize, spec.tLh, famT, maxW);
    }
    const oPitch = spec.oLh + (o.ruby?.band || 0), tPitch = spec.tLh + (t.ruby?.band || 0);
    const h = o.lines.length * oPitch + (t.lines.length ? spec.gap + t.lines.length * tPitch : 0);
    return { idx: g.idx, ol: o.lines, tl: t.lines, oRuby: o.ruby, tRuby: t.ruby, famO, famT, h, spec };
}
function drawKind(ctx, lines, ruby, x, y, lh, align) {
    if (ruby)
        return (0, common_js_1.drawRubyLines)(ctx, lines, x, y, lh, align, ruby);
    return (0, common_js_1.drawLines)(ctx, lines, x, y, lh, align, true);
}
function drawGroup(ctx, m, x, y, col, align) {
    const s = m.spec;
    (0, common_js_1.setFont)(ctx, s.oW, s.oSize, m.famO);
    ctx.fillStyle = col.o;
    const oh = drawKind(ctx, m.ol, m.oRuby, x, y, s.oLh, align);
    if (m.tl.length) {
        (0, common_js_1.setFont)(ctx, s.tW, s.tSize, m.famT);
        ctx.fillStyle = col.t;
        drawKind(ctx, m.tl, m.tRuby, x, y + oh + s.gap, s.tLh, align);
    }
}
function stackHeight(ms, gap, extra = () => 0) {
    return ms.reduce((sum, m, i) => sum + m.h + extra(m) + (i ? gap : 0), 0);
}
function pushHit(env, idx, x, y, w, h, gap) {
    env.hits.push({ index: idx, x, y: y - gap / 2, w, h: h + gap });
}
function placeholder(ctx, env, x, y, align, color, draw) {
    if (!draw)
        return;
    (0, common_js_1.setFont)(ctx, env.fp.w.regular, 15, env.fp.zh);
    ctx.fillStyle = color;
    (0, common_js_1.drawLines)(ctx, [PLACEHOLDER], x, y, 22, align, true);
}
function ellipsize(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW)
        return text;
    const chars = Array.from(text);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > maxW)
        chars.pop();
    return chars.join('') + '…';
}
/** Title + artist block; returns the new y. */
function titleBlock(ctx, env, o) {
    const t = (env.st.title || '').trim(), a = (env.st.artist || '').trim();
    let y = o.y;
    if (t) {
        (0, common_js_1.setFont)(ctx, o.tW, o.tSize, (0, common_js_1.familyFor)(env.fp, t));
        const ls = (0, common_js_1.wrapIn)(ctx, t, o.maxW).slice(0, o.maxLines || 3);
        if (o.draw)
            ctx.fillStyle = o.tColor;
        y += (0, common_js_1.drawLines)(ctx, ls, o.x, y, o.tLh, o.align, o.draw);
    }
    if (a) {
        if (t)
            y += o.gap;
        (0, common_js_1.setFont)(ctx, o.aW, o.aSize, (0, common_js_1.familyFor)(env.fp, a));
        const ls = (0, common_js_1.wrapIn)(ctx, a, o.maxW).slice(0, o.maxLines || 3);
        if (o.draw)
            ctx.fillStyle = o.aColor;
        y += (0, common_js_1.drawLines)(ctx, ls, o.x, y, o.aLh, o.align, o.draw);
    }
    return y;
}
function timesRow(ctx, env, x, right, y, color) {
    const ex = env.st.extras;
    (0, common_js_1.setFont)(ctx, 400, 12, common_js_1.MONO);
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(ex.cur || '', x, y);
    ctx.textAlign = 'right';
    ctx.fillText(ex.dur || '', right, y);
}
/** Optional QR code and date stamp at the bottom of the long templates. */
function footer(ctx, env, o) {
    const ex = env.st.extras;
    const showQr = env.sup.qr && ex.qr && (ex.link || '').trim();
    const showDate = env.sup.date && ex.date && (ex.dateText || '').trim();
    if (!showQr && !showDate)
        return o.y;
    const y = o.y + o.gapTop;
    const rowH = showQr ? o.qrSize : 16;
    if (o.draw) {
        if (showQr) {
            const ok = (0, common_js_1.drawQR)(ctx, ex.link.trim(), o.x, y, o.qrSize, o.c.qrFg, o.c.qrBg);
            if (ok) {
                const src = (ex.source || '').trim();
                const tx = o.x + o.qrSize + 16;
                const maxW = o.right - tx - (showDate ? 120 : 0);
                (0, common_js_1.setFont)(ctx, env.fp.w.regular, 14, env.fp.zh);
                ctx.fillStyle = o.c.text;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(ellipsize(ctx, QR_LABEL, maxW), tx, y + rowH / 2 - (src ? 10 : 0));
                if (src) {
                    (0, common_js_1.setFont)(ctx, env.fp.w.regular, 12, (0, common_js_1.familyFor)(env.fp, src));
                    ctx.fillStyle = o.c.sub;
                    ctx.fillText(ellipsize(ctx, src, maxW), tx, y + rowH / 2 + 11);
                }
            }
        }
        if (showDate) {
            (0, common_js_1.setFont)(ctx, 400, 11, common_js_1.MONO);
            ctx.fillStyle = o.c.date;
            (0, common_js_1.drawSpaced)(ctx, ex.dateText.trim(), o.right, y + rowH / 2, 0.6, 'right');
        }
    }
    return y + rowH;
}
/** OKLab distance between two hex colours (0 = identical, ~0.1 = clearly different). */
function okDistance(a, b) {
    const p = (0, color_js_1.hexToOklch)(a), q = (0, color_js_1.hexToOklch)(b);
    const ar = p.H * Math.PI / 180, br = q.H * Math.PI / 180;
    return Math.hypot(p.L - q.L, p.C * Math.cos(ar) - q.C * Math.cos(br), p.C * Math.sin(ar) - q.C * Math.sin(br));
}
// ---------- 紧凑（Apple Music 风格：无边框封面头 + 丝绒双色微光背景 + 醒目主歌词层级） ----------
const compact = {
    coverMax: 76, coverMin: 0, center: true,
    layout(ctx, env, p, draw) {
        const st = env.st, ex = st.extras, fs = p.fs, ls = env.lhScale || 1, w = env.fp.w;
        const c = env.pal;
        const align = st.align === 'center' ? 'center' : 'left';
        const off = p.off || 0;
        const padX = 40, innerW = 460;
        if (draw) {
            // Subtle velvety cover-derived backdrop: base tint + gentle directional depth + soft top-left bloom
            ctx.fillStyle = c.bg;
            ctx.fillRect(0, 0, common_js_1.W, env.canvasH);
            const wash = ctx.createLinearGradient(0, 0, common_js_1.W * 0.85, env.canvasH);
            wash.addColorStop(0, (0, color_js_1.withAlpha)(c.container, c.isDark ? 0.55 : 0.7));
            wash.addColorStop(0.5, (0, color_js_1.withAlpha)(c.bg, 0));
            wash.addColorStop(1, (0, color_js_1.withAlpha)(c.isDark ? '#000000' : c.container, c.isDark ? 0.24 : 0.45));
            ctx.fillStyle = wash;
            ctx.fillRect(0, 0, common_js_1.W, env.canvasH);
            const bloom = ctx.createRadialGradient(padX + 44, 72 + off, 12, padX + 44, 72 + off, 360);
            bloom.addColorStop(0, (0, color_js_1.withAlpha)(c.accent, c.isDark ? 0.16 : 0.12));
            bloom.addColorStop(1, (0, color_js_1.withAlpha)(c.accent, 0));
            ctx.fillStyle = bloom;
            ctx.fillRect(0, 0, common_js_1.W, env.canvasH);
        }
        // Floating Apple Music–style header: rounded cover + crisp bold title & soft artist directly on canvas
        let y = 46 + off;
        const cov = 76, hg = 18;
        const metaX = padX + cov + hg, metaW = innerW - cov - hg;
        const metaOpts = {
            x: metaX, maxW: metaW, align: 'left', maxLines: 2,
            tSize: 22 * fs, tLh: 28 * fs, tW: w.bold, tColor: c.on,
            aSize: 15.5 * fs, aLh: 21 * fs, aW: w.regular, aColor: (0, color_js_1.withAlpha)(c.on, c.isDark ? 0.68 : 0.65), gap: 3,
        };
        const metaH = titleBlock(ctx, env, { ...metaOpts, y: 0, draw: false });
        const headH = Math.max(cov, metaH);
        if (draw) {
            (0, common_js_1.drawCoverCard)(ctx, env.cover.source, padX, y + (headH - cov) / 2, cov, 14, { color: c.shadow, blur: 22, y: 8, fill: c.bg }, env.k);
            titleBlock(ctx, env, { ...metaOpts, y: y + (headH - metaH) / 2, draw: true });
        }
        y += headH + 36;
        // Lyrics: Apple Music–inspired confident bold hierarchy; unfocused lines softly dim back
        const base = {
            oSize: 25.5 * fs, oLh: 35 * fs * ls, oW: w.bold,
            tSize: 15.5 * fs, tLh: 23 * fs * ls, tW: w.regular,
            gap: 5 * fs * ls,
        };
        const lx = align === 'center' ? common_js_1.W / 2 : padX, maxW = innerW;
        const ms = p.groups.map((g) => measureGroup(ctx, env, g, maxW, base));
        const gap = 26 * fs * ls;
        if (!ms.length) {
            placeholder(ctx, env, lx, y, align, c.onVar, draw);
            y += 22;
        }
        ms.forEach((m, i) => {
            if (i)
                y += gap;
            const on = env.focus.has(m.idx);
            if (draw) {
                const subCol = (0, color_js_1.withAlpha)(c.on, c.isDark ? 0.68 : 0.66);
                const col = !env.hasFocus ? { o: c.on, t: subCol }
                    : on ? { o: c.accent, t: (0, color_js_1.withAlpha)(c.on, c.isDark ? 0.84 : 0.8) }
                        : { o: (0, color_js_1.withAlpha)(c.on, 0.36), t: (0, color_js_1.withAlpha)(c.on, 0.32) };
                drawGroup(ctx, m, lx, y, col, align);
            }
            pushHit(env, m.idx, padX - 4, y, innerW + 8, m.h, gap);
            y += m.h;
        });
        if (env.sup.progress && ex.progress) {
            y += 34;
            if (draw) {
                (0, common_js_1.drawWave)(ctx, padX, y + 10, innerW, (0, common_js_1.progressFraction)(ex), { active: c.accent, track: c.track }, 4, 3, 26);
                timesRow(ctx, env, padX, padX + innerW, y + 32, c.onVar);
            }
            y += 42;
        }
        y = footer(ctx, env, {
            x: padX, right: padX + innerW, y, gapTop: 34, qrSize: 72, draw,
            c: { text: c.on, sub: c.onVar, date: c.onVar, qrFg: '#111111', qrBg: '#FFFFFF' },
        });
        if (draw) {
            drawSignature(ctx, env, (0, color_js_1.withAlpha)(c.on, c.isDark ? 0.4 : 0.38), padX + innerW, env.canvasH - 22);
        }
        return y + 54 - off;
    },
};
// ---------- 经典 ----------
const classic = {
    coverMax: 540, coverMin: 240, center: false,
    layout(ctx, env, p, draw) {
        const st = env.st, fs = p.fs, w = env.fp.w;
        const c = env.pal;
        const align = st.align === 'center' ? 'center' : 'left';
        const ch = p.cover;
        // Fade the cover into the background only when its bottom edge is close to the background;
        // a long fade between unrelated colours reads as a smudge, so it shortens and then disappears.
        const edgeGap = okDistance(env.analysis.edges.bottom, c.bg);
        const fade = edgeGap <= 0.1 ? 132 : edgeGap <= 0.22 ? 56 : 0;
        if (draw) {
            ctx.fillStyle = c.bg;
            ctx.fillRect(0, 0, common_js_1.W, env.canvasH);
            (0, common_js_1.drawCoverFit)(ctx, env.cover.source, 0, 0, common_js_1.W, ch, 0.3);
            if (fade) {
                const g = ctx.createLinearGradient(0, ch - fade, 0, ch);
                g.addColorStop(0, (0, color_js_1.withAlpha)(c.bg, 0));
                g.addColorStop(1, c.bg);
                ctx.fillStyle = g;
                ctx.fillRect(0, ch - fade, common_js_1.W, fade + 1);
            }
        }
        const hasMeta = (st.title || '').trim() || (st.artist || '').trim();
        // With the long fade the title sits on the faded edge of the cover, as in the design;
        // otherwise it starts below the cover.
        let y = !hasMeta ? ch : fade === 132 ? ch - 36 : ch + 28;
        y = titleBlock(ctx, env, {
            x: align === 'center' ? common_js_1.W / 2 : 36, y, maxW: 468, align, draw,
            tSize: 28 * fs, tLh: 36 * fs, tW: w.medium, tColor: c.on,
            aSize: 15 * fs, aLh: 22 * fs, aW: w.regular, aColor: c.onVar, gap: 4,
        });
        y += 40;
        const ls = env.lhScale || 1;
        const spec = { oSize: 21 * fs, oLh: 31 * fs * ls, oW: w.medium, tSize: 14.5 * fs, tLh: 22 * fs * ls, tW: w.regular, gap: 6 * fs * ls };
        const lx = align === 'center' ? common_js_1.W / 2 : 36;
        const ms = p.groups.map((g) => measureGroup(ctx, env, g, 468, spec));
        const gap = 32 * fs * ls;
        if (!ms.length) {
            placeholder(ctx, env, lx, y, align, c.onVar, draw);
            y += 22;
        }
        ms.forEach((m, i) => {
            if (i)
                y += gap;
            const on = env.focus.has(m.idx);
            if (draw)
                drawGroup(ctx, m, lx, y, on ? { o: c.accent, t: c.accent } : { o: c.on, t: c.onVar }, align);
            pushHit(env, m.idx, 24, y, 492, m.h, gap);
            y += m.h;
        });
        y = footer(ctx, env, {
            x: 36, right: 504, y, gapTop: 52, qrSize: 64, draw,
            c: { text: c.on, sub: c.onVar, date: c.onVar, qrFg: '#111111', qrBg: '#FFFFFF' },
        });
        if (draw) {
            drawSignature(ctx, env, (0, color_js_1.withAlpha)(c.on, c.isDark ? 0.38 : 0.36), 504, env.canvasH - 24);
        }
        return y + 64;
    },
};
// ---------- photo templates: shared pieces ----------
/** Neutral (never tinted) text colours for text that sits on a photo. */
function photoInk(dark) {
    return dark
        ? { ink: '#FFFFFF', ink2: 'rgba(255, 255, 255, 0.8)', sub: 'rgba(255, 255, 255, 0.78)', time: 'rgba(255, 255, 255, 0.72)', wave: '#FFFFFF', track: 'rgba(255, 255, 255, 0.3)', tone: '0, 0, 0' }
        : { ink: '#15171C', ink2: 'rgba(21, 23, 28, 0.78)', sub: 'rgba(21, 23, 28, 0.72)', time: 'rgba(21, 23, 28, 0.7)', wave: '#15171C', track: 'rgba(21, 23, 28, 0.25)', tone: '255, 255, 255' };
}
/** Gradients only where text sits: a band at the top for the title row, and one under the lyrics. */
function textShades(ctx, H, lyricsTop, ink, dark) {
    const t = ink.tone;
    const top = ctx.createLinearGradient(0, 0, 0, 120);
    top.addColorStop(0, `rgba(${t}, ${dark ? 0.45 : 0.55})`);
    top.addColorStop(1, `rgba(${t}, 0)`);
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, common_js_1.W, 120);
    const from = Math.max(0, lyricsTop - 90);
    const bot = ctx.createLinearGradient(0, from, 0, H);
    bot.addColorStop(0, `rgba(${t}, 0)`);
    bot.addColorStop(0.3, `rgba(${t}, ${dark ? 0.42 : 0.55})`);
    bot.addColorStop(1, `rgba(${t}, ${dark ? 0.64 : 0.78})`);
    ctx.fillStyle = bot;
    ctx.fillRect(0, from, common_js_1.W, H - from);
}
/** Thumbnail, title, artist and optional date along the top of a photo card. */
function photoHeader(ctx, env, ink) {
    const st = env.st, ex = st.extras, w = env.fp.w;
    (0, common_js_1.drawCoverCard)(ctx, env.cover.source, 32, 32, 64, 14, null, env.k);
    const showDate = env.sup.date && ex.date && (ex.dateText || '').trim();
    let dateW = 0;
    if (showDate) {
        (0, common_js_1.setFont)(ctx, 400, 11, common_js_1.MONO);
        dateW = ctx.measureText(ex.dateText.trim()).width + ex.dateText.trim().length * 0.6 + 16;
    }
    const tx = 110, tMax = common_js_1.W - tx - 32 - dateW;
    const t = (st.title || '').trim(), a = (st.artist || '').trim();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (t) {
        (0, common_js_1.setFont)(ctx, w.medium, 17, (0, common_js_1.familyFor)(env.fp, t));
        ctx.fillStyle = ink.ink;
        ctx.fillText(ellipsize(ctx, t, tMax), tx, a ? 52 : 64);
    }
    if (a) {
        (0, common_js_1.setFont)(ctx, w.regular, 13, (0, common_js_1.familyFor)(env.fp, a));
        ctx.fillStyle = ink.sub;
        ctx.fillText(ellipsize(ctx, a, tMax), tx, t ? 75 : 64);
    }
    if (showDate) {
        (0, common_js_1.setFont)(ctx, 400, 11, common_js_1.MONO);
        ctx.fillStyle = ink.time;
        (0, common_js_1.drawSpaced)(ctx, ex.dateText.trim(), common_js_1.W - 32, 64, 0.6, 'right');
    }
}
/** Lyrics for the photo templates: bottom-aligned; focus is marked by brightness only. */
function photoLyrics(ctx, env, p, H, draw) {
    const st = env.st, ex = st.extras, fs = p.fs, ls = env.lhScale || 1, w = env.fp.w;
    const spec = { oSize: 28 * fs, oLh: 38 * fs * ls, oW: w.bold, tSize: 16 * fs, tLh: 24 * fs * ls, tW: w.regular, gap: 6 * fs * ls };
    const gap = 28 * fs * ls;
    const ms = p.groups.map((g) => measureGroup(ctx, env, g, 476, spec));
    const lyrH = ms.length ? stackHeight(ms, gap) : 22;
    const showProg = env.sup.progress && ex.progress;
    const padBot = st.watermark ? 44 : 32;
    const bottom = showProg ? 32 + 42 : 0;
    const natural = 32 + 64 + 32 + lyrH + bottom + padBot;
    const top = Math.max(128, (H || natural) - padBot - bottom - lyrH);
    return {
        natural, top, showProg,
        draw(ink) {
            const align = st.align === 'center' ? 'center' : 'left';
            const lx = align === 'center' ? common_js_1.W / 2 : 32;
            let ly = top;
            if (!ms.length)
                placeholder(ctx, env, lx, ly, align, ink.ink2, true);
            ms.forEach((m, i) => {
                if (i)
                    ly += gap;
                const on = env.focus.has(m.idx);
                ctx.globalAlpha = env.hasFocus && !on ? 0.4 : 1;
                drawGroup(ctx, m, lx, ly, { o: ink.ink, t: ink.ink2 }, align);
                ctx.globalAlpha = 1;
                pushHit(env, m.idx, 24, ly, 492, m.h, gap);
                ly += m.h;
            });
            if (showProg) {
                const py = H - padBot - 42;
                (0, common_js_1.drawWave)(ctx, 32, py + 10, 476, (0, common_js_1.progressFraction)(ex), { active: ink.wave, track: ink.track }, 4, 3, 30);
                timesRow(ctx, env, 32, common_js_1.W - 32, py + 34, ink.time);
            }
            drawSignature(ctx, env, env.darkMode ? 'rgba(255, 255, 255, 0.44)' : 'rgba(21, 23, 28, 0.42)', common_js_1.W - 32, H - 17);
        },
    };
}
/** A design-px rectangle as device px for the blur cache. */
const dev = (env, v) => Math.max(1, Math.round(v * env.k));
/** Offscreen card-sized canvas (device px) with the same transform as the card. */
function cardLayer(env, H) {
    const c = document.createElement('canvas');
    c.width = dev(env, common_js_1.W);
    c.height = dev(env, H);
    const g = c.getContext('2d');
    g.setTransform(env.k, 0, 0, env.k, 0, 0);
    return { c, g };
}
/** Keep a vertical band of a layer: stops are [position 0..1, alpha]. */
function maskVertical(layer, H, stops) {
    const g = layer.g;
    g.globalCompositeOperation = 'destination-in';
    const m = g.createLinearGradient(0, 0, 0, H);
    for (const [pos, a] of stops)
        m.addColorStop(pos, `rgba(0, 0, 0, ${a})`);
    g.fillStyle = m;
    g.fillRect(0, 0, common_js_1.W, H);
    g.globalCompositeOperation = 'source-over';
}
// ---------- 沉浸：完整封面 · 轻模糊 ----------
const immersive = {
    coverMax: 0, coverMin: 0, center: false,
    layout(ctx, env, p, draw) {
        const H = env.H || 960;
        const lyr = photoLyrics(ctx, env, p, H, draw);
        if (!draw)
            return lyr.natural;
        const dark = env.darkMode;
        const ink = photoInk(dark);
        const src = env.cover.source;
        const sigma = exports.BLUR_SIGMA[env.st.blur.immersive] ?? exports.BLUR_SIGMA.mid;
        // Far layer: the cover heavily blurred, filling the whole frame (fills the bands above and below).
        const side = Math.max(common_js_1.W, H);
        const far = blurred(env, src, dev(env, side), dev(env, side), 48 * env.k);
        ctx.drawImage(far, (common_js_1.W - side) / 2, (H - side) / 2, side, side);
        // Near layer: the whole square cover, lightly blurred, fading into the far layer at top and bottom.
        const near = blurred(env, src, dev(env, common_js_1.W), dev(env, common_js_1.W), sigma * env.k);
        const y0 = H > common_js_1.W ? Math.round((H - common_js_1.W) / 2) : 0;
        if (H > common_js_1.W) {
            const layer = cardLayer(env, H);
            layer.g.drawImage(near, 0, y0, common_js_1.W, common_js_1.W);
            const fade = Math.min(120, (H - common_js_1.W) / 2 + 60);
            maskVertical(layer, H, [[0, 0], [(y0) / H, 0], [(y0 + fade) / H, 1], [(y0 + common_js_1.W - fade) / H, 1], [(y0 + common_js_1.W) / H, 0], [1, 0]]);
            ctx.drawImage(layer.c, 0, 0, common_js_1.W, H);
        }
        else {
            ctx.drawImage(near, 0, 0, common_js_1.W, common_js_1.W);
        }
        ctx.fillStyle = `rgba(${ink.tone}, ${dark ? 0.18 : 0.22})`;
        ctx.fillRect(0, 0, common_js_1.W, H);
        textShades(ctx, H, lyr.top, ink, dark);
        photoHeader(ctx, env, ink);
        lyr.draw(ink);
        return lyr.natural;
    },
};
// ---------- 景深：铺满取景 · 上清下柔 ----------
/** Crop offset (design px) so that the chosen point of the cover sits in the middle of the card. */
function depthCrop(state, analysis, H) {
    const S = Math.round(H * 1.04);
    const fx = state.depthX ?? analysis.focus.x ?? 0.5;
    const x0 = Math.min(0, Math.max(common_js_1.W - S, Math.round(common_js_1.W / 2 - fx * S)));
    return { S, x0, y0: Math.round((H - S) / 2), range: S - common_js_1.W };
}
const DEPTH_FAR = { light: 18, mid: 30, heavy: 44 };
const depth = {
    coverMax: 0, coverMin: 0, center: false,
    layout(ctx, env, p, draw) {
        const H = env.H || 960;
        const lyr = photoLyrics(ctx, env, p, H, draw);
        if (!draw)
            return lyr.natural;
        const dark = env.darkMode;
        const ink = photoInk(dark);
        const src = env.cover.source;
        const { S, x0, y0 } = depthCrop(env.st, env.analysis, H);
        const farSigma = DEPTH_FAR[env.st.blur.depth] ?? DEPTH_FAR.mid;
        const sizes = dev(env, S);
        const far = blurred(env, src, sizes, sizes, farSigma * env.k);
        const mid = blurred(env, src, sizes, sizes, farSigma / 3 * env.k);
        // Bottom: far blur everywhere; middle band: lighter blur; top: the sharp cover.
        ctx.drawImage(far, x0, y0, S, S);
        const midLayer = cardLayer(env, H);
        midLayer.g.drawImage(mid, x0, y0, S, S);
        maskVertical(midLayer, H, [[0, 1], [0.55, 1], [0.78, 0], [1, 0]]);
        ctx.drawImage(midLayer.c, 0, 0, common_js_1.W, H);
        const nearLayer = cardLayer(env, H);
        (0, common_js_1.drawCoverFit)(nearLayer.g, src, x0, y0, S, S);
        maskVertical(nearLayer, H, [[0, 1], [0.32, 1], [0.55, 0], [1, 0]]);
        ctx.drawImage(nearLayer.c, 0, 0, common_js_1.W, H);
        ctx.fillStyle = `rgba(${ink.tone}, ${dark ? 0.1 : 0.14})`;
        ctx.fillRect(0, 0, common_js_1.W, H);
        textShades(ctx, H, lyr.top, ink, dark);
        photoHeader(ctx, env, ink);
        lyr.draw(ink);
        return lyr.natural;
    },
};
// ---------- 留白 ----------
const quiet = {
    coverMax: 244, coverMin: 128, center: false,
    layout(ctx, env, p, draw) {
        const st = env.st, ex = st.extras, fs = p.fs, w = env.fp.w;
        const fixedH = env.H;
        const baseH = fixedH || 960;
        const align = st.align === 'center' ? 'center' : 'left';
        const topY = baseH <= 600 ? 52 : baseH <= 720 ? 74 : 96;
        const minGap = baseH <= 600 ? 32 : 52;
        const cs = fixedH ? Math.min(p.cover, Math.round(fixedH * 0.3)) : p.cover;
        const ls = env.lhScale || 1;
        const spec = { oSize: 20 * fs, oLh: 30 * fs * ls, oW: w.medium, tSize: 13.5 * fs, tLh: 20.5 * fs * ls, tW: w.regular, gap: 5 * fs * ls };
        const boldSpec = { ...spec, oW: w.bold };
        const gap = 22 * fs * ls;
        const ms = p.groups.map((g) => measureGroup(ctx, env, g, 460, env.focus.has(g.idx) ? boldSpec : spec));
        const lyrH = ms.length ? stackHeight(ms, gap) : 22;
        const showProg = env.sup.progress && ex.progress;
        const showNote = env.sup.note && ex.note && (ex.noteText || '').trim();
        const progBlockH = showProg ? 40 + 32 : 0;
        const bottomPad = showNote ? 76 : (baseH <= 600 ? 44 : 68);
        const minTop = topY + cs + minGap;
        // Keep generous serene whitespace when lyrics are short; rise smoothly as more lines are added.
        const idealTop = baseH - bottomPad - progBlockH - lyrH;
        const sparseCap = Math.round(baseH * 0.63);
        const lyTop = Math.max(minTop, Math.min(idealTop, sparseCap));
        const contentEnd = lyTop + lyrH + progBlockH + bottomPad;
        const need = fixedH ? contentEnd : Math.max(960, contentEnd);
        if (!draw)
            return need;
        const P = env.pal;
        const c = { bg: P.bg, ink: P.on, ink2: P.onVar, dot: P.accent, track: (0, color_js_1.withAlpha)(P.on, 0.18) };
        ctx.fillStyle = c.bg;
        ctx.fillRect(0, 0, common_js_1.W, env.canvasH);
        if (env.sup.date && ex.date && (ex.dateText || '').trim()) {
            (0, common_js_1.setFont)(ctx, 400, 11, common_js_1.MONO);
            ctx.fillStyle = c.ink2;
            (0, common_js_1.drawSpaced)(ctx, ex.dateText.trim(), common_js_1.W - 40, Math.max(30, topY / 2), 1.3, 'right');
        }
        // When the background is (almost) the cover's own edge colour, the square would dissolve into it;
        // a faint shadow keeps its outline.
        const blends = Math.min(okDistance(env.analysis.edges.top, c.bg), okDistance(env.analysis.edges.bottom, c.bg)) < 0.08;
        const coverShadow = blends ? { color: P.isDark ? 'rgba(0, 0, 0, 0.45)' : (0, color_js_1.withAlpha)(P.on, 0.22), blur: 18, y: 6, fill: c.bg } : null;
        (0, common_js_1.drawCoverCard)(ctx, env.cover.source, 40, topY, cs, 6, coverShadow, env.k);
        // Vertical title and artist on the right edge, shrunk if they would reach the lyrics.
        const maxV = Math.max(96, lyTop - 36 - topY);
        const t = (st.title || '').trim(), a = (st.artist || '').trim();
        if (t) {
            const fam = (0, common_js_1.familyFor)(env.fp, t);
            let size = 22 * fs;
            (0, common_js_1.setFont)(ctx, w.medium, size, fam);
            const h0 = (0, common_js_1.verticalHeight)(ctx, t, size, 0.32);
            if (h0 > maxV) {
                size = Math.max(12, size * maxV / h0);
                (0, common_js_1.setFont)(ctx, w.medium, size, fam);
            }
            ctx.fillStyle = c.ink;
            (0, common_js_1.drawVertical)(ctx, t, common_js_1.W - 44 - 14, topY, size, 0.32);
        }
        if (a) {
            const fam = (0, common_js_1.familyFor)(env.fp, a);
            let size = 12 * fs;
            (0, common_js_1.setFont)(ctx, w.regular, size, fam);
            const h0 = (0, common_js_1.verticalHeight)(ctx, a, size, 0.28);
            if (h0 > maxV) {
                size = Math.max(9, size * maxV / h0);
                (0, common_js_1.setFont)(ctx, w.regular, size, fam);
            }
            ctx.fillStyle = c.ink2;
            (0, common_js_1.drawVertical)(ctx, a, common_js_1.W - 44 - (t ? 28 + 14 + 8 : 8), topY, size, 0.28);
        }
        let ly = lyTop;
        const lx = align === 'center' ? common_js_1.W / 2 : 40;
        if (!ms.length)
            placeholder(ctx, env, lx, ly, align, c.ink2, true);
        ms.forEach((m, i) => {
            if (i)
                ly += gap;
            const on = env.focus.has(m.idx);
            const col = !env.hasFocus || on
                ? { o: c.ink, t: c.ink2 }
                : { o: (0, color_js_1.withAlpha)(c.ink, 0.44), t: (0, color_js_1.withAlpha)(c.ink2, 0.48) };
            drawGroup(ctx, m, lx, ly, col, align);
            pushHit(env, m.idx, 24, ly, 492, m.h, gap);
            ly += m.h;
        });
        if (showProg) {
            const py = ly + 40;
            const frac = (0, common_js_1.progressFraction)(ex);
            ctx.fillStyle = c.track;
            ctx.fillRect(40, py + 3.25, 460, 1.5);
            ctx.fillStyle = c.ink;
            ctx.fillRect(40, py + 3.25, 460 * frac, 1.5);
            ctx.fillStyle = c.dot;
            ctx.beginPath();
            ctx.arc(40 + 460 * frac, py + 4, 4, 0, Math.PI * 2);
            ctx.fill();
            (0, common_js_1.setFont)(ctx, 400, 11, common_js_1.MONO);
            ctx.fillStyle = c.ink2;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${ex.cur || ''} / ${ex.dur || ''}`, 40, py + 24);
        }
        if (showNote) {
            const n = ex.noteText.trim();
            (0, common_js_1.setFont)(ctx, w.regular, 11, (0, common_js_1.familyFor)(env.fp, n));
            ctx.fillStyle = c.ink2;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(ellipsize(ctx, n, st.watermark ? 340 : 460), 40, env.canvasH - 36);
        }
        drawSignature(ctx, env, (0, color_js_1.withAlpha)(P.on, P.isDark ? 0.38 : 0.36), common_js_1.W - 40, showNote ? env.canvasH - 36 : env.canvasH - 26);
        return need;
    },
};
exports.TEMPLATES = { compact, classic, immersive, quiet, depth };

};
__mods["render/index.js"] = function(require, module, exports){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FONT_PRESETS = exports.LINE_GAP_MULT = exports.LINE_GAPS = exports.BLUR_LEVELS = exports.TEMPLATE_ORDER = exports.TEMPLATE_INFO = exports.depthCrop = exports.BLUR_SIGMA = exports.DESIGN_WIDTH = void 0;
exports.modeOf = modeOf;
exports.makeDefaultCover = makeDefaultCover;
exports.prepareCover = prepareCover;
exports.fallbackAnalysis = fallbackAnalysis;
exports.groupsOf = groupsOf;
exports.ratioFor = ratioFor;
exports.renderCard = renderCard;
exports.fontsToLoad = fontsToLoad;
// Public render API. Renders a card onto a canvas at any scale.
const lyrics_js_1 = require("../lyrics.js");
const ruby_js_1 = require("../ruby.js");
const color_js_1 = require("../color.js");
const common_js_1 = require("./common.js");
const templates_js_1 = require("./templates.js");
Object.defineProperty(exports, "BLUR_SIGMA", { enumerable: true, get: function () { return templates_js_1.BLUR_SIGMA; } });
Object.defineProperty(exports, "depthCrop", { enumerable: true, get: function () { return templates_js_1.depthCrop; } });
exports.DESIGN_WIDTH = common_js_1.W;
const ALL_RATIOS = ['auto', '4:5', '9:16', '1:1'];
const PHOTO_RATIOS = ['9:16', '4:5', '1:1']; // the photo templates need a fixed frame
// supports.style = the 忠实/柔和/鲜明/单色 control changes this template;
// supports.blur = it has a blur strength; supports.crop = the cover can be moved left/right.
exports.TEMPLATE_INFO = {
    compact: { label: '紧凑', defaultRatio: 'auto', ratios: ALL_RATIOS, supports: { dark: true, style: true, blur: false, crop: false, progress: true, qr: true, date: true, note: false } },
    classic: { label: '经典', defaultRatio: 'auto', ratios: ALL_RATIOS, supports: { dark: true, style: true, blur: false, crop: false, progress: false, qr: true, date: true, note: false } },
    immersive: { label: '沉浸', defaultRatio: '9:16', ratios: PHOTO_RATIOS, supports: { dark: true, style: false, blur: true, crop: false, progress: true, qr: false, date: true, note: false } },
    depth: { label: '景深', defaultRatio: '9:16', ratios: PHOTO_RATIOS, supports: { dark: true, style: false, blur: true, crop: true, progress: true, qr: false, date: true, note: false } },
    quiet: { label: '留白', defaultRatio: 'auto', ratios: ALL_RATIOS, supports: { dark: true, style: true, blur: false, crop: false, progress: true, qr: false, date: true, note: true } },
};
exports.TEMPLATE_ORDER = ['compact', 'classic', 'immersive', 'depth', 'quiet'];
exports.BLUR_LEVELS = ['light', 'mid', 'heavy'];
exports.LINE_GAPS = ['tight', 'normal', 'loose'];
exports.LINE_GAP_MULT = { tight: 0.86, normal: 1, loose: 1.2 };
exports.FONT_PRESETS = {
    sans: { label: '黑体' }, serif: { label: '明朝' }, round: { label: '圆体' }, hand: { label: '手写（系统）' }, genryu: { label: '源流 Bold' }, genwan: { label: '源云明体' }, zhuque: { label: '朱雀仿宋' }, custom: { label: '导入的字体' },
};
const RATIO_HEIGHT = { '4:5': 675, '9:16': 960, '1:1': 540 };
const EXTRA_DEFAULTS = {
    date: false, dateText: '', note: false, noteText: '', progress: false, cur: '01:52', dur: '04:05',
    qr: false, link: '', source: '',
};
/** Light/dark setting of one template; older saves stored booleans. */
function modeOf(value) {
    if (value === true || value === 'dark')
        return 'dark';
    if (value === false || value === 'light')
        return 'light';
    return 'auto';
}
function makeDefaultCover() {
    return (0, common_js_1.makeDefaultCover)();
}
function prepareCover(source) {
    const width = source.naturalWidth || source.videoWidth || source.width;
    const height = source.naturalHeight || source.videoHeight || source.height;
    return { source, width, height };
}
/** What renderCard assumes when a caller has no cover analysis yet. */
function fallbackAnalysis() {
    const o = (0, color_js_1.hexToOklch)(color_js_1.FALLBACK_SEED);
    return {
        swatches: [{ hex: color_js_1.FALLBACK_SEED, L: o.L, C: o.C, H: o.H, share: 1, role: 'base' }],
        defaultIndex: 0, accent: null, meanL: 0.5, focus: { x: 0.5, y: 0.5 },
        edges: { top: color_js_1.FALLBACK_SEED, bottom: color_js_1.FALLBACK_SEED },
    };
}
function groupsOf(state) {
    return (0, lyrics_js_1.parseLyrics)(state.lyrics || '', state.parseMode || 'bilingual');
}
/** The ratio a template will actually use (photo templates have no long-image mode). */
function ratioFor(template, ratio) {
    const info = exports.TEMPLATE_INFO[template] || exports.TEMPLATE_INFO.compact;
    return info.ratios.includes(ratio) ? ratio : info.defaultRatio;
}
function normalize(state) {
    const dark = {};
    for (const t of exports.TEMPLATE_ORDER)
        dark[t] = modeOf(state.dark?.[t]);
    const blur = { immersive: 'mid', depth: 'mid' };
    for (const t of ['immersive', 'depth'])
        if (exports.BLUR_LEVELS.includes(state.blur?.[t]))
            blur[t] = state.blur[t];
    const depthX = typeof state.depthX === 'number' && Number.isFinite(state.depthX) ? Math.min(1, Math.max(0, state.depthX)) : null;
    const lineGap = exports.LINE_GAPS.includes(state.lineGap) ? state.lineGap : 'normal';
    const watermark = state.watermark !== false;
    return {
        template: 'compact', title: '', artist: '', lyrics: '', parseMode: 'bilingual', focus: [], seed: color_js_1.FALLBACK_SEED,
        variant: 'content', font: 'sans', scale: 1, lineGap, watermark, align: 'left', showTrans: true, showRuby: true, ratio: 'auto',
        ...state,
        dark, blur, depthX, lineGap, watermark,
        extras: { ...EXTRA_DEFAULTS, ...(state.extras || {}) },
    };
}
/** When a fixed ratio can't hold everything, drop the unfocused group farthest from the first focused one. */
function dropGroup(groups, focus) {
    const anchor = groups.find((g) => focus.has(g.idx))?.idx ?? 0;
    let worst = -1, dist = -1;
    groups.forEach((g, i) => {
        if (focus.has(g.idx))
            return;
        const d = Math.abs(g.idx - anchor) + (g.idx > anchor ? 0.5 : 0);
        if (d > dist) {
            dist = d;
            worst = i;
        }
    });
    if (worst < 0)
        worst = groups.length - 1;
    return groups.filter((_, i) => i !== worst);
}
/** Find cover size, type scale and group list that fit a fixed ratio. */
function solve(ctx, env, T) {
    const base = Math.max(0.6, Math.min(1.5, Number(env.st.scale) || 1));
    const p = { fs: base, cover: T.coverMax, groups: env.groups, off: 0 };
    let h = T.layout(ctx, env, p, false);
    let dropped = 0;
    if (!env.H)
        return { p, h: Math.ceil(h), dropped };
    let guard = 0;
    while (h > env.H + 0.5 && guard++ < 120) {
        if (T.coverMin && p.cover > T.coverMin)
            p.cover = Math.max(T.coverMin, p.cover - 24);
        else if (p.fs > base * 0.72)
            p.fs = Math.max(base * 0.72, p.fs * 0.95);
        else if (p.groups.length > 1) {
            p.groups = dropGroup(p.groups, env.focus);
            dropped++;
        }
        else
            break;
        h = T.layout(ctx, env, p, false);
    }
    if (T.center && h < env.H)
        p.off = (env.H - h) / 2;
    return { p, h: env.H, dropped };
}
/**
 * Draw the card. Sets canvas.width/height. Returns design size, pixel size, the scale used,
 * hit boxes for lyric groups (design coordinates), how many groups a fixed ratio had to drop,
 * the ratio actually used, and for 景深 the crop (design px) so the app can drag it.
 */
function renderCard(canvas, state, assets, opts = {}) {
    const st = normalize(state);
    const name = templates_js_1.TEMPLATES[st.template] ? st.template : 'compact';
    const T = templates_js_1.TEMPLATES[name];
    const info = exports.TEMPLATE_INFO[name];
    // os / ts: the original and translation as furigana segments (ruby folded into plain text when hidden).
    const showRuby = st.showRuby !== false;
    const groups = groupsOf(st).map((g, idx) => ({ ...g, idx, os: (0, ruby_js_1.rubySegments)(g.o, showRuby), ts: (0, ruby_js_1.rubySegments)(g.t, showRuby) }));
    const hasRubySeg = (segs) => segs.some((s) => s.r !== undefined);
    const focus = new Set((st.focus || []).filter((i) => Number.isInteger(i) && i >= 0 && i < groups.length));
    const ratio = ratioFor(name, st.ratio);
    const H = RATIO_HEIGHT[ratio] || null;
    const analysis = assets.analysis || fallbackAnalysis();
    const mode = st.dark[name];
    const env = {
        st, assets, analysis, cover: assets.cover, fp: (0, common_js_1.preset)(st),
        pal: (0, color_js_1.cardPalette)({ seed: st.seed || color_js_1.FALLBACK_SEED, accent: analysis.accent, style: st.variant || 'content', mode, meanL: analysis.meanL }),
        darkMode: (0, color_js_1.resolveDark)(mode, analysis.meanL),
        lhScale: exports.LINE_GAP_MULT[st.lineGap] || 1,
        sup: info.supports, groups, focus, hasFocus: focus.size > 0, H, k: 1, hits: [], canvasH: 0,
        ruby: { o: groups.some((g) => hasRubySeg(g.os)), t: !!st.showTrans && groups.some((g) => hasRubySeg(g.ts)) },
        purpose: opts.purpose || 'preview',
    };
    const measureCtx = canvas.getContext('2d');
    measureCtx.setTransform(1, 0, 0, 1, 0, 0);
    const { p, h, dropped } = solve(measureCtx, env, T);
    let k = Number(opts.scale) || 2;
    const maxArea = opts.maxArea || 16e6;
    if (common_js_1.W * k * h * k > maxArea)
        k = Math.sqrt(maxArea / (common_js_1.W * h));
    canvas.width = Math.max(1, Math.round(common_js_1.W * k));
    canvas.height = Math.max(1, Math.round(h * k));
    k = canvas.width / common_js_1.W;
    env.k = k;
    env.canvasH = h;
    env.hits = [];
    const ctx = canvas.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    T.layout(ctx, env, p, true);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const crop = name === 'depth' ? (0, templates_js_1.depthCrop)(st, analysis, h) : null;
    return { width: common_js_1.W, height: h, pixelWidth: canvas.width, pixelHeight: canvas.height, scale: k, hits: env.hits, dropped, ratio, crop };
}
/** Web fonts the current state needs; the app passes each to document.fonts.load(). */
function fontsToLoad(state) {
    const st = normalize(state);
    const fp = (0, common_js_1.preset)(st);
    const text = [st.title, st.artist, st.lyrics, st.extras.noteText, st.extras.source, '长按识别二维码收听歌词会出现在这里']
        .join('').slice(0, 6000);
    const weights = [...new Set([fp.w.regular, fp.w.medium, fp.w.bold])];
    const out = [];
    for (const [family, available] of fp.web) {
        for (const weight of weights)
            if (available.includes(weight))
                out.push({ family, weight, text });
    }
    out.push({ family: 'Roboto Mono', weight: 400, text: `0123456789:./·°C ${st.extras.dateText || ''}${st.extras.cur || ''}${st.extras.dur || ''}` });
    return out;
}

};
var color = __req("color.js");
var index = __req("render/index.js");
global.Lyrics4UEngine = {
  analyzeCover: color.analyzeCover,
  FALLBACK_SEED: color.FALLBACK_SEED,
  renderCard: index.renderCard,
  makeDefaultCover: index.makeDefaultCover,
  prepareCover: index.prepareCover,
  fallbackAnalysis: index.fallbackAnalysis,
};
})(window);