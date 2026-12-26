import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { removeItem, setQty, selectCartTotal } from '../features/cart/cartSlice.js';
import { formatPrice } from '../format.js';

const ORDER_EMAIL = 'info@charmainemacdonald.com';

/** A mailto: link with the cart contents filled in; ordering is by email until checkout is built. */
function orderLink(items, total) {
    const shop = window.location.origin + import.meta.env.BASE_URL;
    const lines = items.map((i) => `${i.qty} x ${i.name} (${formatPrice(i.priceAud)} each)\n${shop}product/${i.slug}`);
    const body = ['I would like to order:', '', ...lines, '', `Total (excl. tax, excl. shipping): ${formatPrice(total)}`, '', 'Delivery address:', ''].join('\r\n');
    return `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent('Print order')}&body=${encodeURIComponent(body)}`;
}

export default function CartPage() {
    const items = useSelector((s) => s.cart.items);
    const total = useSelector(selectCartTotal);
    const dispatch = useDispatch();
    if (!items.length) return <p className="notice">Your cart is empty. <Link to="/">Browse the shop</Link></p>;
    return (
        <>
            <h1>Cart</h1>
            <table className="cart">
                <tbody>
                    {items.map((i) => (
                        <tr key={i.id}>
                            <td className="cart-img">{i.image && <img src={i.image} alt="" />}</td>
                            <td><Link to={`/product/${i.slug}`}>{i.name}</Link></td>
                            <td>
                                <input type="number" min="1" max={i.max} value={i.qty} aria-label={`Quantity for ${i.name}`}
                                    onChange={(e) => dispatch(setQty({ id: i.id, qty: Number(e.target.value) || 1 }))} />
                            </td>
                            <td>{formatPrice(i.priceAud * i.qty)}</td>
                            <td><button className="link" onClick={() => dispatch(removeItem(i.id))}>Remove</button></td>
                        </tr>
                    ))}
                </tbody>
                <tfoot><tr><td colSpan="3">Total (excl. tax, excl. shipping)</td><td colSpan="2"><strong>{formatPrice(total)}</strong></td></tr></tfoot>
            </table>
            <p><a className="primary" href={orderLink(items, total)}>Order by email</a></p>
            <p className="muted">
                If the button doesn’t open your email program, send the print titles and your delivery address to {ORDER_EMAIL}.
                I will reply to organise payment and delivery.
            </p>
        </>
    );
}
