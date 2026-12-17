import { Info } from 'lucide-react';

export default function Footer({ visible }) {
  return (
    <footer className={`p-6 md:px-12 bg-surface-sunken border-t border-gray-900 z-40 ${!visible ? 'hidden md:block' : 'block'}`}>
      <div className="flex flex-col md:flex-row items-center gap-6 max-w-7xl mx-auto">
        <div className="p-3 bg-gray-900 rounded-2xl border border-gray-800">
          <Info className="w-5 h-5 text-gray-500" aria-hidden="true" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12">
          <p className="text-[10px] md:text-xs text-gray-500 leading-relaxed uppercase tracking-wider" lang="fr">
            <strong className="text-gray-400 block mb-1">FRN / DISCLAIMER</strong>
            Ce lecteur est un outil open source de démonstration. Aucune donnée n'est hébergée. Les flux sont routés directement. <br /> © 2026
            Open Reels Player by Bitamine. Tous droits réservés.
          </p>
          <p className="text-[10px] md:text-xs text-gray-500 leading-relaxed uppercase tracking-wider" lang="en">
            <strong className="text-gray-400 block mb-1">ENG / DISCLAIMER</strong>
            This player is an open-source demo tool. No data is hosted on our infrastructure. Streams are proxied direct from source. <br /> ©
            2026 Open Reels Player by Bitamine. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
