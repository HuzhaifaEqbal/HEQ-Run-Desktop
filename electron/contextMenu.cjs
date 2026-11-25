const { Menu, clipboard, shell } = require('electron');

// Electron has no right-click menu by default. This adds the usual one (in Arabic) to any window:
// spelling fixes, cut/copy/paste in text fields, copy selected text, links and images, select all.
function attachContextMenu(webContents, { allowInspect = false } = {}) {
  webContents.on('context-menu', (event, params) => {
    const items = [];
    const { editFlags, isEditable, selectionText, linkURL, mediaType, srcURL, misspelledWord, dictionarySuggestions } = params;
    const hasText = Boolean(selectionText && selectionText.trim());

    if (isEditable && misspelledWord) {
      for (const word of (dictionarySuggestions || []).slice(0, 5)) items.push({ label: word, click: () => webContents.replaceMisspelling(word) });
      if (!dictionarySuggestions?.length) items.push({ label: 'لا توجد اقتراحات', enabled: false });
      items.push({ label: 'إضافة إلى القاموس', click: () => webContents.session.addWordToSpellCheckerDictionary(misspelledWord) });
      items.push({ type: 'separator' });
    }

    if (linkURL) {
      items.push({ label: 'فتح الرابط في المتصفح', click: () => /^https?:\/\//i.test(linkURL) && shell.openExternal(linkURL) });
      items.push({ label: 'نسخ الرابط', click: () => clipboard.writeText(linkURL) });
      items.push({ type: 'separator' });
    }

    if (mediaType === 'image' && srcURL) {
      items.push({ label: 'نسخ الصورة', click: () => webContents.copyImageAt(params.x, params.y) });
      if (/^https?:\/\//i.test(srcURL)) items.push({ label: 'نسخ رابط الصورة', click: () => clipboard.writeText(srcURL) });
      items.push({ type: 'separator' });
    }

    if (isEditable) {
      items.push(
        { label: 'تراجع', role: 'undo', enabled: editFlags.canUndo },
        { label: 'إعادة', role: 'redo', enabled: editFlags.canRedo },
        { type: 'separator' },
        { label: 'قص', role: 'cut', enabled: editFlags.canCut && hasText },
        { label: 'نسخ', role: 'copy', enabled: editFlags.canCopy && hasText },
        { label: 'لصق', role: 'paste', enabled: editFlags.canPaste },
        { label: 'لصق كنص فقط', role: 'pasteAndMatchStyle', enabled: editFlags.canPaste },
        { type: 'separator' },
        { label: 'تحديد الكل', role: 'selectAll', enabled: editFlags.canSelectAll }
      );
    } else if (hasText) {
      items.push({ label: 'نسخ', role: 'copy' }, { type: 'separator' }, { label: 'تحديد الكل', role: 'selectAll' });
    } else {
      items.push({ label: 'تحديد الكل', role: 'selectAll' });
    }

    if (allowInspect) {
      items.push({ type: 'separator' }, { label: 'فحص العنصر', click: () => webContents.inspectElement(params.x, params.y) });
    }

    // Drop separators at the edges or doubled.
    const clean = items.filter((item, i, all) => item.type !== 'separator' || (i > 0 && i < all.length - 1 && all[i - 1].type !== 'separator'));
    Menu.buildFromTemplate(clean).popup();
  });
}

module.exports = { attachContextMenu };
