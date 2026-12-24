import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { removeItem, setQty, selectCartTotal } from '../features/cart/cartSlice.js';
import { formatPrice } from '../format.js';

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
            <button className="primary" disabled title="Checkout and payment are not built yet">Checkout (coming soon)</button>
        </>
    );
}
