import React from 'react';
import { pageNumbers } from '@sweety/shared';
export function Pagination({
  page,
  total,
  limit,
  go,
}: {
  page: number;
  total: number;
  limit: number;
  go: (n: number) => void;
}) {
  const last = Math.ceil(total / limit);
  const numbers = pageNumbers(page, last);
  const move = (n: number) => {
    go(n);
    window.scrollTo(0, 0);
  };
  const link = (n: number) => (
    <button
      key={n}
      aria-current={page === n ? 'page' : undefined}
      aria-label={'Page ' + n}
      onClick={() => move(n)}
    >
      {n}
    </button>
  );
  return (
    <footer className="pager paper">
      <p>
        Page {page} of {last} · {total} {total === 1 ? 'reading' : 'readings'}
      </p>
      {last > 1 && (
        <>
          <div role="navigation" aria-label="History pages">
            <button disabled={page === 1} onClick={() => move(page - 1)}>
              Previous
            </button>
            {numbers[0] !== 1 && (
              <>
                {link(1)}
                {numbers[0] !== 2 && <span>…</span>}
              </>
            )}
            {numbers.map(link)}
            {numbers.at(-1) !== last && (
              <>
                {numbers.at(-1) !== last - 1 && <span>…</span>}
                {link(last)}
              </>
            )}
            <button disabled={page === last} onClick={() => move(page + 1)}>
              Next
            </button>
          </div>
          <form
            key={page}
            onSubmit={(e) => {
              e.preventDefault();
              move(Number(new FormData(e.currentTarget).get('page')));
            }}
          >
            <label>
              Go to page{' '}
              <input
                type="number"
                name="page"
                min={1}
                max={last}
                required
                inputMode="numeric"
              />
            </label>
            <button>Go</button>
          </form>
        </>
      )}
    </footer>
  );
}
