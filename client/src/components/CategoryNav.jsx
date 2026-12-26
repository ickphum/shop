import { NavLink, useLocation } from 'react-router-dom';
import { useGetCategoriesQuery, resolveCategoryChain } from '../features/catalogue/catalogueApi.js';

/** Current category path from the URL: /a/b/c -> 'a/b/c' (relative to the basename). Other pages keep no category selected. */
export const useCategoryPath = () => {
    const { pathname } = useLocation();
    return /^\/(product|cart|admin)(\/|$)/.test(pathname) ? '' : decodeURIComponent(pathname).replace(/^\/|\/$/g, '');
};

function Row({ nodes, className }) {
    return (
        <div className={className}>
            <ul>
                {nodes.map((n) => (
                    <li key={n.id}>
                        <NavLink to={`/${n.path}`}>{n.name} <small>({n.count})</small></NavLink>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Level 1: sections. Level 2/3: series group, then series - only shown when the selected node has children. */
export default function CategoryNav() {
    const { data: tree = [], isError } = useGetCategoriesQuery();
    const chain = resolveCategoryChain(tree, useCategoryPath());
    if (isError) return <p className="notice">Could not load categories.</p>;
    const rows = [tree, ...chain.map((c) => c.children)].slice(0, 3).filter((r) => r.length);
    return (
        <nav className="category-nav" aria-label="Categories">
            {rows.map((nodes, i) => <Row key={i} nodes={nodes} className={`level level-${i + 1}`} />)}
        </nav>
    );
}
