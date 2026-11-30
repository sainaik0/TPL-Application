import React from 'react';

export default function Loader({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-[#4B5850]">
      <div className="w-8 h-8 rounded-full border-3 border-[#DCE4DE] border-t-[#144D31] animate-spin" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
